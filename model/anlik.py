"""Kayıt botu her parçadan sonra çağırır: klasördeki son iki saatin seferlerini çıkarır, canlı trafik sapmasını <klasör>/anlik.json dosyasına yazar.
  python3 model/anlik.py kayit2"""
import datetime as dt, glob, json, os, subprocess, sys, tempfile
import collections, csv, gzip
import genel
from sefer import KOK, oku_satir, seferler, tek_yer

kok = os.path.abspath(sys.argv[1])
simdi = dt.datetime.now(dt.timezone(dt.timedelta(hours=3))).replace(tzinfo=None)
gun, bas = (simdi - dt.timedelta(hours=3)).date().isoformat(), (simdi - dt.timedelta(minutes=130)).strftime('%Y-%m-%d %H:%M:%S')
T = collections.defaultdict(list)
for f in glob.glob(os.path.join(kok, gun, 'konum-*.csv*')):
    with (gzip.open(f, 'rt', encoding='utf-8') if f.endswith('.gz') else open(f, encoding='utf-8')) as d:
        for r in csv.DictReader(d):
            if r['saat'] >= bas:
                oku_satir(T, gun, r)
T = {k: tek_yer(sorted(v)) for k, v in T.items()}
mf = os.path.join(KOK, 'uygulama', 'model.json')
m = json.load(open(mf, encoding='utf-8'))
S, _ = seferler(Y=genel.ag_yollari(), T=T, bas={tuple(map(int, k.split('-'))): v for k, v in m.get('basla', {}).items()})
with tempfile.NamedTemporaryFile('w', suffix='.json') as f:
    json.dump([[g, h, y, o, [[round(t), round(s)] for t, s in n]] for g, h, y, o, n in S], f)
    f.flush()
    subprocess.run(['node', os.path.join(KOK, 'model', 'anlik.mjs'), 'yayin', f.name, mf, os.path.join(kok, 'anlik.json')], check=True)
