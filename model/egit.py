"""Varış süresi modeli: kendi kayıtlarımızdan sıfırdan eğitilir, telefonda çalışır.

İki parça var:
  1. Yol tablosu: her hattın her 250 metresi için, geçmiş seferlerden öğrenilen ortalama geçiş süresi.
  2. Küçük sinir ağı: tablonun verdiği süreyi saate, güne ve otobüsün son dakikalardaki hızına göre düzeltir;
     en erken, orta ve en geç varışı (yüzde 10, 50, 90) birlikte söyler.
Ağ ancak hiç görmediği seferlerde tablodan daha iyi tahmin ediyorsa kullanılır. Ölçümler model/sonuc.json dosyasına yazılır.

Kullanım: python3 model/egit.py
"""
import collections, json, math, os, sys
import datetime as dt
import numpy as np
import genel, saat
from sefer import KOK, yollar, seferler, gecis

PARCA = 250.0
YONLER = [(h, y) for h in (602, 748, 749, 800) for y in (1, 2)]
rng = np.random.default_rng(35)
CIZGI = {a: genel.Cizgi(y) for a, y in yollar().items()}
MER, KAT = {a: saat.merkez(y) for a, y in yollar().items()}, saat.SAAT       # KAT: saatin yavaşlatma çarpanı, aşağıda kayıtla güncellenir


# ---------- 1. Yol tablosu ----------
def tablo(S, Y, k=5.0, onsel=None):
    """{(hat, yön): [saniye/metre, ...]} Az veri olan parçalar, aynı yoldan geçen bütün hatlardan öğrenilen hıza yaklaşır (genel.py)."""
    par = {a: np.zeros((2, int(math.ceil(Y[a].uz / PARCA)))) for a in YONLER}
    if onsel is None:
        G = genel.ogren(S, CIZGI)
        onsel = {a: genel.tablo(G, CIZGI[a], Y[a].uz) for a in YONLER}
    for a, sure, s0, s1 in genel.parcalar(S, 100.0):
        if a not in par:
            continue
        h, b = sure / (s1 - s0), int(s0 // PARCA)
        while b * PARCA < s1:
            i, z = max(s0, b * PARCA), min(s1, (b + 1) * PARCA)
            if z > i and b < par[a].shape[1]:
                par[a][0, b] += h * (z - i)
                par[a][1, b] += z - i
            b += 1
    return {a: (par[a][0] + k * PARCA * onsel[a]) / (par[a][1] + k * PARCA) for a in YONLER}


def tablo_sure(T, a, s0, s1):
    """Tabloya göre s0'dan s1'e kaç saniye"""
    p, t, s = T[a], 0.0, s0
    while s < s1:
        b = min(int(s // PARCA), len(p) - 1)
        z = min(s1, (b + 1) * PARCA) if b < len(p) - 1 else s1
        t += p[b] * (z - s)
        s = z
    return t


# ---------- 2. Örnekler ----------
def ozellik(a, Y, T, t, s0, s1, son):
    """Ağın gördüğü sayılar. js/hesap.js içindeki ozellik() ile birebir aynı olmalı."""
    t0 = tablo_sure(T, a, s0, s1)
    d = dt.datetime.fromtimestamp(t, dt.timezone(dt.timedelta(hours=3)))
    saat = d.hour + d.minute / 60
    if son and son[1] >= 300 and son[0] >= 45:
        oran = math.log(max(0.33, min(3.0, son[0] / max(1.0, son[2]))))
        var = 1.0
    else:
        oran, var = 0.0, 0.0
    x = [math.log(max(20.0, t0) / 60) / 2, (s1 - s0) / 20000, oran, var,
         math.sin(saat * math.pi / 12), math.cos(saat * math.pi / 12), math.sin(saat * math.pi / 6), math.cos(saat * math.pi / 6),
         1.0 if d.weekday() == 5 else 0.0, 1.0 if d.weekday() == 6 else 0.0]
    x += [1.0 if a == b else 0.0 for b in YONLER]
    return x, max(20.0, t0)


def son_hiz(n, i, T, a, pencere=300):
    """Son 5 dakikada geçen süre, gidilen metre ve tablonun o yol için verdiği süre"""
    j = i
    while j > 0 and n[i][0] - n[j - 1][0] <= pencere:
        j -= 1
    if j == i:
        return None
    return n[i][0] - n[j][0], n[i][1] - n[j][1], tablo_sure(T, a, n[j][1], n[i][1])


def ornekler(S, Y, T):
    X, B, G, K, A, F = [], [], [], [], [], []
    for no, (gun, hat, yon, oto, n) in enumerate(S):
        a, y = (hat, yon), Y[hat, yon]
        hedef = sorted({y.durak[k['durak']][2] for k in y.aktarma} | {y.durak[i][2] for i in range(4, len(y.durak), 6)})
        aktarma = {y.durak[k['durak']][2] for k in y.aktarma}
        for m in hedef:
            v = gecis(n, min(m, y.uz - 60))
            if v is None:
                continue
            for i, (t, s) in enumerate(n):
                if t >= v - 20 or m - s < 200:
                    break
                x, t0 = ozellik(a, Y, T, t, s, m, son_hiz(n, i, T, a))
                X.append(x), B.append(t0), G.append(v - t), K.append(no), A.append(m in aktarma), F.append(saat.carpan(*saat.an(t), MER[a], KAT))
    return np.array(X), np.array(B), np.array(G), np.array(K), np.array(A), np.array(F)


# ---------- 3. Ağ ----------
Q = np.array([0.1, 0.5, 0.9])


def kur(g, h1=16, h2=8):
    W = [rng.normal(0, 1 / math.sqrt(g), (g, h1)), np.zeros(h1), rng.normal(0, 1 / math.sqrt(h1), (h1, h2)), np.zeros(h2), rng.normal(0, 0.05, (h2, 3)), np.array([-1.6, 0.0, -1.6])]
    return W


def ileri(W, X):
    a = np.tanh(X @ W[0] + W[1])
    b = np.tanh(a @ W[2] + W[3])
    c = b @ W[4] + W[5]
    sp = np.log1p(np.exp(-np.abs(c))) + np.maximum(c, 0)
    return a, b, c, np.stack([c[:, 1] - sp[:, 0], c[:, 1], c[:, 1] + sp[:, 2]], 1)


def egit(X, B, G, tur=1500, lr=0.004, L2=2e-4):
    """Hedef: log(gerçek süre / tablo süresi). Yüzdelik (pinball) kaybı, Adam."""
    H = np.log(np.maximum(15, G) / B)[:, None]
    W = kur(X.shape[1])
    M = [np.zeros_like(w) for w in W]
    V = [np.zeros_like(w) for w in W]
    ag = np.sqrt(B / B.mean())[:, None]          # uzun yolculukta hata daha önemli
    for i in range(1, tur + 1):
        k = rng.integers(0, len(X), min(2048, len(X)))
        x, h, w = X[k], H[k], ag[k]
        a, b, c, o = ileri(W, x)
        g = np.where(h > o, -Q, 1 - Q) * w / len(x)
        sg = 1 / (1 + np.exp(-c))
        dc = np.stack([-g[:, 0] * sg[:, 0], g.sum(1), g[:, 2] * sg[:, 2]], 1)
        db = (dc @ W[4].T) * (1 - b * b)
        da = (db @ W[2].T) * (1 - a * a)
        D = [x.T @ da, da.sum(0), a.T @ db, db.sum(0), b.T @ dc, dc.sum(0)]
        o_lr = lr * 0.5 * (1 + math.cos(math.pi * i / tur))
        for j in range(6):
            d = D[j] + (L2 * W[j] if j % 2 == 0 else 0)
            M[j] = 0.9 * M[j] + 0.1 * d
            V[j] = 0.999 * V[j] + 0.001 * d * d
            W[j] = W[j] - o_lr * (M[j] / (1 - 0.9 ** i)) / (np.sqrt(V[j] / (1 - 0.999 ** i)) + 1e-8)
    return W


def pinball(G, P):
    e = G[:, None] - P
    return float(np.mean(np.maximum(Q * e, (Q - 1) * e)))


def yayilim(B, G):
    """Ağ yokken tablonun yanılma payı: log oranın yüzdelikleri, kısa ve uzun yolculuk için ayrı"""
    r = np.log(np.maximum(15, G) / B)
    s = []
    for a, z in ((0, 300), (300, 900), (900, 1e9)):
        m = (B >= a) & (B < z)
        s.append([float(v) for v in np.quantile(r[m] if m.sum() > 60 else r, [0.1, 0.5, 0.9])])
    return s


def genislet(p, ek):
    """Kayıt birkaç günlükken pay genişler (genel.ek_pay)"""
    return [[o - np.hypot(o - a, ek * 0.8), o, o + np.hypot(z - o, ek)] for a, o, z in p] if ek else p


def yay(s, B):
    s = np.array(s)
    k = np.where(B < 300, 0, np.where(B < 900, 1, 2))
    return B[:, None] * np.exp(s[k])


def olc(G, P, A):
    e = np.abs(G - P[:, 1]) / 60
    return {'ortalama_hata_dk': round(float(e.mean()), 2), 'aktarmada_hata_dk': round(float(e[A].mean()), 2) if A.any() else None,
            'yuzde80_araliga_giren': round(float(np.mean((G >= P[:, 0]) & (G <= P[:, 2]))), 3), 'pinball_sn': round(pinball(G, P), 2)}


if __name__ == '__main__':
    Y = yollar()
    HAM, bilgi = seferler(Y=Y)
    KAT = saat.ogren(genel.kalanlar(HAM))
    S = saat.duzle(HAM, MER, KAT)
    gunler = sorted({s[0] for s in S})
    print('sefer', len(S), 'gün', gunler, dict(bilgi))
    # Sınama: birden çok gün varsa her günü sırayla dışarıda bırak, yoksa seferleri beşe böl
    kume = [[i for i, s in enumerate(S) if s[0] == g] for g in gunler] if len(gunler) >= 3 else [list(range(i, len(S), 5)) for i in range(5)]
    top = collections.defaultdict(list)
    for dis in kume:
        d = set(dis)
        ic = [s for i, s in enumerate(S) if i not in d]
        ds = [S[i] for i in dis]
        if len(ic) < 5 or not ds:
            continue
        T = tablo(ic, Y)
        X, B, G, K, A, _ = ornekler(ic, Y, T)
        x, b, g, _, a, f = ornekler(ds, Y, T)
        if not len(x):
            continue
        # Karşılaştırma 1: hattın ortalama hızı
        hiz = {q: np.sum([n[-1][0] - n[0][0] for _, h, y, _, n in ic if (h, y) == q] or [1]) / np.sum([n[-1][1] - n[0][1] for _, h, y, _, n in ic if (h, y) == q] or [9]) for q in YONLER}
        yon = x[:, 10:18].argmax(1)
        sb = np.array([hiz[YONLER[i]] for i in yon]) * x[:, 1] * 20000
        top['G'].append(g), top['A'].append(a), top['B'].append(b), top['F'].append(f)
        top['ortalama hız'].append(np.stack([sb * 0.75, sb, sb * 1.35], 1))
        top['yol tablosu'].append(yay(yayilim(B, G), b))
        W = egit(X, B, G)
        top['sinir ağı'].append(b[:, None] * np.exp(ileri(W, x)[3]))
    son = {'tarih': dt.datetime.now(dt.timezone(dt.timedelta(hours=3))).strftime('%Y-%m-%d %H:%M'), 'gun': gunler, 'sefer': len(S), 'konum': bilgi['konum'], 'sinama': 'her gün sırayla dışarıda bırakıldı' if len(gunler) >= 3 else 'seferler beşe bölündü, hepsi aynı günlerden', 'olcum': {}}
    G, A, F = np.concatenate(top['G']), np.concatenate(top['A']), np.concatenate(top['F'])       # hata gerçek dakikayla ölçülür
    for ad in ('ortalama hız', 'yol tablosu', 'sinir ağı'):
        son['olcum'][ad] = olc(G * F, np.concatenate(top[ad]) * F[:, None], A)
        print(f'{ad:14s}', son['olcum'][ad])
    son['ornek'] = int(len(G))
    ag_iyi = len(gunler) >= 3 and son['olcum']['sinir ağı']['pinball_sn'] < son['olcum']['yol tablosu']['pinball_sn'] * 0.98
    son['kullanilan'] = 'sinir ağı' if ag_iyi else 'yol tablosu'
    # Son model: bütün veriyle
    T = tablo(S, Y)
    X, B, G, K, A, _ = ornekler(S, Y, T)
    m = {'surum': son['tarih'], 'parca': PARCA, 'saat': KAT, 'tablo': {f'{h}-{y}': [round(float(v), 4) for v in T[h, y]] for h, y in YONLER}, 'yayilim': genislet(yayilim(np.concatenate(top['B']), np.concatenate(top['G'])), genel.ek_pay(S)),   # yanılma payı görülmemiş seferlerden
         'ag': None, 'bilgi': {k: son[k] for k in ('tarih', 'gun', 'sefer', 'konum', 'kullanilan')}}
    if ag_iyi:
        W = egit(X, B, G, tur=4000)
        m['ag'] = [np.round(w, 4).tolist() for w in W]
        son['agirlik'] = int(sum(w.size for w in W))
    # Bütün İzmir: kaydı olmayan hatlar da yolun öğrenilen hızından tahmin edilir (genel.py)
    if os.path.exists(os.path.join(KOK, 'uygulama', 'ag.json')):
        parca, bilgi2 = genel.butun_hatlar(S, atla=set(YONLER), K=KAT)
        m.update(parca)
        veri = json.load(open(os.path.join(KOK, 'uygulama', 'veri.json')))
        tar = lambda g: '3' if g.weekday() == 6 else '2' if g.weekday() == 5 else '1'
        m['kalkis'], kac = genel.kalkis_sapmasi(HAM, lambda h, y, g: veri['hat'][str(h)]['kalkis'][tar(g)][str(y)] if str(h) in veri['hat'] else [])
        son['butun_ag'] = dict(bilgi2, kalkis_sapmasi_dk=m['kalkis'], kalkis_sayisi=kac)
        m['bilgi'].update(ekSefer=bilgi2['ek_sefer'], hatSay=bilgi2['hat'], kapsam=bilgi2['kapsam'], gorulmemisHata=bilgi2['hic_gorulmemis_hat_hata_dk'])
        print('bütün ağ:', son['butun_ag'])
    json.dump(m, open(os.path.join(KOK, 'uygulama', 'model.json'), 'w'), separators=(',', ':'))
    json.dump(son, open(os.path.join(KOK, 'model', 'sonuc.json'), 'w'), ensure_ascii=False, indent=1)
    # Canlı trafik düzeltmesinin sıfır noktası: modelin kendi kayıtlarındaki olağan sapma (anlik.mjs)
    if m.get('genel'):
        import subprocess
        os.makedirs(os.path.join(KOK, 'cikti'), exist_ok=True)
        yol = os.path.join(KOK, 'cikti', 'seferler.json')
        json.dump([[g, h, y, o, [[round(t), round(s)] for t, s in n]] for g, h, y, o, n in HAM + genel.ek_seferler(genel.ag_yollari())[0]], open(yol, 'w'), separators=(',', ':'))
        subprocess.run(['node', os.path.join(KOK, 'model', 'anlik.mjs'), 'taban', yol, os.path.join(KOK, 'uygulama', 'model.json')], check=True)
    print('kullanılan:', son['kullanilan'], '| model.json', os.path.getsize(os.path.join(KOK, 'uygulama', 'model.json')), 'bayt')
