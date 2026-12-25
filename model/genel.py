"""Kaydını tutmadığımız hatlar için de varış süresi: hattı değil, yolu öğrenir.

Kayıtlı seferlerin geçtiği her 200 metrelik yol karesinin hızı yönüyle birlikte tutulur; aynı yoldan geçen başka hat bu hızı kullanır.
Hiç kayıt olmayan yolda süre, mesafe, durak sayısı ve dönüşlerden hesaplanır; bu üç katsayı da kayıtlardan öğrenilir.
Çıktı: her hattın her yönü için 250 metrelik parçaların süresi, uygulama/model.json içindeki "genel" alanı.

Kullanım: python3 model/genel.py            (sınama)
"""
import bisect, collections, csv, glob, gzip, json, math, os
import datetime as dt
import numpy as np
import saat
from sefer import KESIM, KOK, Yol, yollar, xy

PARCA, KARE = 250.0, 200.0
EN_AZ, EN_COK, BASAMAK = 0.035, 0.75, 90            # saniye/metre; tek harfe sığsın diye 90 basamak


def coz(s):
    """Google çizgi kodlamasını açar: [enlem, boylam, ...] yüz binde bir derece"""
    o, i, a, b = [], 0, 0, 0
    while i < len(s):
        for k in (0, 1):
            v = kay = 0
            while True:
                c = ord(s[i]) - 63
                i += 1
                v |= (c & 31) << kay
                kay += 5
                if c < 32:
                    break
            d = ~(v >> 1) if v & 1 else v >> 1
            if k == 0:
                a += d
            else:
                b += d
        o += [a, b]
    return o


def ag_yollari():
    """Bütün ağ: {(hat, yön): Yol}. Kayıtlı dört hat uygulama/veri.json'dan gelir ki tablolarıyla aynı çizgi kullanılsın."""
    a = json.load(open(os.path.join(KOK, 'uygulama', 'ag.json'), encoding='utf-8'))
    Y = {}
    for h, o in a['hat'].items():
        for y, (son, cizgi, durak, s) in o['y'].items():
            m, D = 0, []
            for i, f in zip(durak, s):
                m += f
                D.append([i, '', m * 10])
            Y[int(h), int(y)] = Yol(h, y, dict(son=son, guz=coz(cizgi), durak=D, aktarma=[]))
    Y.update(yollar())
    return Y


def ek_kayitlar(kok):
    """kayit2 ve kayit3 dallarındaki sıkıştırılmış dosyalar"""
    from sefer import kayitlar
    return kayitlar(kok)


class Cizgi:
    """Yol boyunca her 25 metrede: kare, durak sayısı, dönüş"""

    def __init__(self, y, adim=25.0):
        self.adim, self.uz = adim, y.uz
        n = max(1, int(y.uz // adim))
        P, C = np.array(y.P), np.array(y.C)
        s = (np.arange(n) + 0.5) * adim
        x, z = np.interp(s, C, P[:, 0]), np.interp(s, C, P[:, 1])
        x2, z2 = np.interp(np.minimum(s + 30, y.uz), C, P[:, 0]), np.interp(np.minimum(s + 30, y.uz), C, P[:, 1])
        x1, z1 = np.interp(np.maximum(s - 30, 0), C, P[:, 0]), np.interp(np.maximum(s - 30, 0), C, P[:, 1])
        aci = np.arctan2(z2 - z1, x2 - x1)
        self.kare = list(zip((x // KARE).astype(int).tolist(), (z // KARE).astype(int).tolist(), np.mod(np.round(aci / (math.pi / 4)), 8).astype(int).tolist()))
        d = np.abs(np.diff(aci, append=aci[-1:]))
        self.don = np.minimum(d, 2 * math.pi - d)
        self.dur = np.zeros(n)
        for q in y.durak:
            self.dur[min(n - 1, max(0, int(q[2] // adim)))] += 1


def parcalar(S, en_az=150.0):
    """(yön, süre, s0, s1). Az ilerlenen kayıtlar birleştirilir ki ışıkta ve durakta geçen süre kaybolmasın."""
    for _, h, y, _, n in S:
        t0, s0 = n[0]
        for (tp, _), (t1, s1) in zip(n, n[1:]):
            if t1 - tp > 420:                         # veri kesilmiş
                t0, s0 = t1, s1
            elif s1 - s0 >= en_az:
                yield (h, y), t1 - t0, s0, s1
                t0, s0 = t1, s1


def ogren(S, Z, onsel_m=350.0):
    """Katsayılar ve kare hızları"""
    A, b, w = [], [], []
    for a, sure, s0, s1 in parcalar(S):
        z = Z[a]
        i, j = int(s0 // z.adim), max(int(s0 // z.adim) + 1, int(s1 // z.adim))
        A.append([s1 - s0, z.dur[i:j].sum(), z.don[i:j].sum()]), b.append(sure), w.append(1 / math.sqrt(max(30.0, sure)))
    A, b, w = np.array(A), np.array(b), np.array(w)
    k = np.array([0.1, 0.0, 0.0])
    for _ in range(400):                              # negatif olmayan en küçük kareler, aykırıları yumuşatarak
        r = b - A @ k
        v = w * np.minimum(1.0, 240.0 / np.maximum(1e-6, np.abs(r)))
        g = A.T @ (v[:, None] ** 2 * A)
        k = np.maximum(k + (A.T @ (v ** 2 * r)) / np.maximum(1e-9, np.diag(g)) * 0.5, [0.03, 0.0, 0.0])
    K = collections.defaultdict(lambda: [0.0, 0.0])
    for a, sure, s0, s1 in parcalar(S):
        z = Z[a]
        i, j = int(s0 // z.adim), max(int(s0 // z.adim) + 1, int(s1 // z.adim))
        h = sure / (s1 - s0)
        for q in z.kare[i:j]:
            K[q][0] += h * z.adim
            K[q][1] += z.adim
    return dict(k=k, kare={q: v for q, v in K.items() if v[1] >= 100}, onsel=onsel_m)


def tablo(G, z, uz):
    """Bir hattın bir yönü için 250 metrelik parçaların saniye/metre değeri"""
    n = len(z.kare)
    on = G['k'][0] + (G['k'][1] * z.dur + G['k'][2] * z.don) / z.adim
    # durak ve dönüşün etkisi yakınına yayılsın
    c = np.convolve(np.pad(on, 5, mode='edge'), np.ones(11) / 11, 'valid')[:n]
    v = np.empty(n)
    for i, q in enumerate(z.kare):
        e = G['kare'].get(q)
        v[i] = (e[0] + G['onsel'] * c[i]) / (e[1] + G['onsel']) if e else c[i]
    p = int(PARCA // z.adim)
    return np.array([v[i * p:(i + 1) * p].mean() if i * p < n else v[-1] for i in range(int(math.ceil(uz / PARCA)))])


def yaz(t):
    """Tabloyu harf harf kodlar: her parça bir harf (basamak arası yaklaşık yüzde 3,5)"""
    b = np.clip(np.round(np.log(np.clip(t, EN_AZ, EN_COK) / EN_AZ) / math.log(EN_COK / EN_AZ) * (BASAMAK - 1)), 0, BASAMAK - 1).astype(int)
    return ''.join(chr(35 + i) if 35 + i != 92 else chr(125) for i in b)       # ters bölü yerine } kullanılır


def sure(T, s0, s1):
    t, s = 0.0, s0
    while s < s1:
        b = min(int(s // PARCA), len(T) - 1)
        z = min(s1, (b + 1) * PARCA) if b < len(T) - 1 else s1
        t += T[b] * (z - s)
        s = z
    return t


def ek_seferler(Y):
    """Öbür hatların seferleri: KAYIT2 ortam değişkenindeki klasörler (iki nokta ile ayrılır), yoksa yandaki kayit2 ve kayit3"""
    from sefer import seferler
    T = {}
    for kok in ek_klasorler():
        for k, v in ek_kayitlar(kok).items():
            T.setdefault(k, []).extend(v)
    if T:
        return seferler(Y=Y, T=T)
    b = collections.Counter()
    b.bas = {}
    return [], b


def ek_klasorler():
    yer = os.environ['KAYIT2'].split(':') if os.environ.get('KAYIT2') else [os.path.join(KOK, a) for a in ('kayit2', 'kayit3')]
    return [k for k in yer if os.path.isdir(k)]


def hat_disarida(S, Z, Y):
    """Her hattı sırayla eğitimden çıkarıp yalnızca öbür hatlardan öğrenilenle tahmin eder. Döner: tahmin, gerçek (boş yol saniyesi), hat, yön, an,
    {(hat, yön): (toplam süre dakika, öbür hatlardan bilinen yol payı)}, bir de kıyas için öbür hatların ortalama hızıyla tahmin (şehir içi ve dışı ayrı)"""
    P, G, H, Q, A, B, D = [], [], [], [], [], {}, []
    for h in sorted({s[1] for s in S}):
        ic = [s for s in S if s[1] != h]
        if len({s[1] for s in ic}) < 2:
            continue
        g = ogren(ic, Z)
        # Kıyas: hattın şehir içindeki payına göre ortalama hız (saniye/metre), öbür hatların seferlerinden doğru uydurularak
        T, u = {}, np.array([s[4][-1][1] - s[4][0][1] for s in ic])
        egim, sabit = np.polyfit([saat.merkez(Y[s[1], s[2]]) for s in ic], np.array([s[4][-1][0] - s[4][0][0] for s in ic]) / u, 1, w=np.sqrt(u))
        for _, hh, y, _, n in S:
            if hh != h:
                continue
            if y not in T:
                T[y] = tablo(g, Z[h, y], Y[h, y].uz)
                B[h, y] = (sure(T[y], 0, Y[h, y].uz) / 60, float(np.mean([q in g['kare'] for q in Z[h, y].kare])))
            for i in range(0, len(n) - 2, 2):
                if n[-1][1] - n[i][1] > 1500:
                    P.append(sure(T[y], n[i][1], n[-1][1])), G.append(n[-1][0] - n[i][0]), H.append(h), Q.append(y), A.append(n[i][0]), D.append((n[-1][1] - n[i][1]) * max(0.05, sabit + egim * saat.merkez(Y[h, y])))
    return np.array(P), np.array(G), np.array(H), np.array(Q), np.array(A), B, np.array(D)


def kendi_tablo(S, a, on, uz, k=5.0):
    """Kendi kaydı olan hattın tablosu: az veri olan parçalar genel tabloya yaklaşır"""
    T = np.zeros((2, len(on)))
    for b, sr, s0, s1 in parcalar([s for s in S if (s[1], s[2]) == a], 100.0):
        h, i = sr / (s1 - s0), int(s0 // PARCA)
        while i * PARCA < s1:
            x, z = max(s0, i * PARCA), min(s1, (i + 1) * PARCA)
            if z > x and i < len(on):
                T[0, i] += h * (z - x)
                T[1, i] += z - x
            i += 1
    return (T[0] + k * PARCA * on) / (T[1] + k * PARCA)


def sefer_disarida(S, Z, Y, kac=5):
    """Kaydı olan hatlar için: seferler beşe bölünür, her parça öbür dördünden öğrenilenle (hattın kendi seferleri de içinde) tahmin edilir.
    Döner: tahmin, gerçek (boş yol saniyesi), hat, an, eğitimde kalan kendi sefer sayısı"""
    kat = np.random.default_rng(7).integers(0, kac, len(S))
    O = []
    for f in range(kac):
        ic = [s for s, k in zip(S, kat) if k != f]
        if not ic:
            continue
        G, say, T = ogren(ic, Z), collections.Counter((s[1], s[2]) for s in ic), {}
        for s, k in zip(S, kat):
            a, n = (s[1], s[2]), s[4]
            if k != f or a not in Z or say[a] < 2:
                continue
            if a not in T:
                T[a] = kendi_tablo(ic, a, tablo(G, Z[a], Y[a].uz), Y[a].uz)
            for i in range(0, len(n) - 2, 2):
                if n[-1][1] - n[i][1] > 1500:
                    O.append((sure(T[a], n[i][1], n[-1][1]), n[-1][0] - n[i][0], a[0], n[i][0], say[a]))
    return np.array(O).reshape(-1, 5).T


SINIF = ((0, 300), (300, 900), (900, 1e9))
SAATLER = list(range(360, 1501, 60))                         # 06.00-25.00


def yuzdelik(v, w, q):
    i = np.argsort(v)
    c = np.cumsum(w[i]) / w.sum()
    return [float(v[i][min(len(v) - 1, int(np.searchsorted(c, x)))]) for x in q]


def hat_agirligi(H):
    """Her hattın ağırlığı eşit: kaydı çok olan hat payı belirlemesin"""
    say = collections.Counter(H.tolist())
    return np.array([1.0 / say[h] for h in H.tolist()])


def paylar(r, P, w, ek):
    """Log oranın (gerçek / söylenen) yüzde 10, 50, 90'ı; kısa, orta, uzun yolculuk için ayrı. ek: kayıtta olmayan günlerin getireceği belirsizlik"""
    O = []
    for lo, hi in SINIF:
        m = (P >= lo) & (P < hi)
        m = m if m.sum() > 60 else np.ones(len(P), bool)
        a, o, z = yuzdelik(r[m], w[m], (0.1, 0.5, 0.9))
        O.append([round(v, 4) for v in (o - math.hypot(o - a, ek * 0.8), o, o + math.hypot(z - o, ek))])
    return O


def saatlik_pay(r, P, w, t, H, ek, az=25.0):
    """Pay günün saatine göre ne kadar genişler: öğlen yol öngörülür, akşam trafiğinde değildir. 1: bütün günün payı.
    Az seferi olan saat, görülmüş saatlerin en genişine yaklaşır; hiç görülmemiş saat (ilk hafta sonu gibi) onu alır.
    Döner: {'dk': [...], 'h': {'1': [[alt, üst], ...], '2': [...]}}; 1 hafta içi, 2 hafta sonu"""
    A = [saat.an(x) for x in t.tolist()]
    dk, gun = np.array([a for a, _ in A]), np.array([1 if g == 1 else 2 for _, g in A])
    c = np.where(P < 300, 0, np.where(P < 900, 1, 2))
    p = np.array(paylar(r, P, w, 0.0))
    ge = lambda x, e: math.hypot(x, e)
    alt, ust = p[c, 1] - p[c, 0], p[c, 2] - p[c, 1]
    e = np.where(r < p[c, 1], (r - p[c, 1]) / alt, (r - p[c, 1]) / ust)          # yolculuğun kendi sınıfına göre: -1 alt sınır, 1 üst sınır
    oa, ou = float(np.average(alt, weights=w)), float(np.average(ust, weights=w))
    ham = {}
    for g in (1, 2):
        for k in SAATLER:
            a = np.maximum(0, 1 - np.abs(dk - k) / 75) * (gun == g)
            sf = len({(h, int(x) // 5400) for h, x, y in zip(H.tolist(), t.tolist(), a.tolist()) if y > 0.2})
            if a.sum() < 40 or sf < 8:
                continue
            q = yuzdelik(e[a > 0], (a * w)[a > 0], (0.1, 0.9))
            ham[g, k] = (ge(max(0.2, -q[0]) * oa, ek * 0.8) / ge(oa, ek * 0.8), ge(max(0.2, q[1]) * ou, ek) / ge(ou, ek), sf)
    dolu = [v for v in ham.values() if v[2] >= az] or list(ham.values())
    en = [max([1.0] + [v[j] for v in dolu]) for j in (0, 1)]
    O = {}
    for g in (1, 2):
        O[str(g)] = []
        for k in SAATLER:
            v = ham.get((g, k))
            u = v[2] / (v[2] + az) if v else 0.0
            O[str(g)].append([round((v[j] * u if v else 0.0) + en[j] * (1 - u), 3) for j in (0, 1)])
    return {'dk': SAATLER, 'h': O}


def kalanlar(S):
    """Saat çarpanını ölçmek için: ön bilgiyle boş yola çevrilmiş her sefer parçasının, bütün saatlerden öğrenilen yol hızına oranı"""
    Y = ag_yollari()
    M, Z = {a: saat.merkez(y) for a, y in Y.items()}, {a: Cizgi(y) for a, y in Y.items()}
    S = saat.duzle(S + ek_seferler(Y)[0], M)
    G, T, O = ogren(S, Z), {}, []
    for _, h, y, _, n in S:
        a = (h, y)
        if a not in T:
            T[a] = tablo(G, Z[a], Y[a].uz)
        i = 0
        for j in range(1, len(n)):
            if n[j][1] - n[i][1] >= 3000 or (j == len(n) - 1 and n[j][1] - n[i][1] >= 1500):
                O.append((*saat.an((n[i][0] + n[j][0]) / 2), M[a], math.log(max(30, n[j][0] - n[i][0]) / max(30, sure(T[a], n[i][1], n[j][1])))))
                i = j
    return O


def tarife_suresi():
    """Resmî tarifeden yolculuk süresi. Günün ilk otobüsü A ucundan kalkıyor, B ucundan ilk kalkış ondan 45 dakika sonraysa aradaki yol
    dinlenmeyle birlikte en çok 45 dakikadır; son seferde de böyle. Kaydı olan hatlarda bu fark, sürenin sabah 9, gece 23 dakika üstünde çıktı.
    Döner: {(hat, yön): [dakika, ...]}"""
    a, O = json.load(open(os.path.join(KOK, 'uygulama', 'ag.json'), encoding='utf-8')), {}
    for h, o in a['hat'].items():
        if '1' not in o['y'] or '2' not in o['y']:
            continue
        K = [_kalkis_ac(x) for x in o['k']['1']]
        if min(len(K[0]), len(K[1])) < 3:
            continue
        O.setdefault((int(h), 1 if K[0][0] <= K[1][0] else 2), []).append(abs(K[0][0] - K[1][0]) - 9)
        O.setdefault((int(h), 1 if K[0][-1] < K[1][-1] else 2), []).append(abs(K[0][-1] - K[1][-1]) - 23)
    return O


def duzeltme(P, V, H, Q, Y, M, T, w=2.0, wt=1.5):
    """Kaydı olmayan yollar için çarpan: benzer hatlarda model ne kadar hızlı kalmış (şehir içi, çevre) ve tarife ne diyor.
    P, V, H, Q: hat_disarida sonucu; T: {(hat, yön): modelin toplam süresi, dakika}. Döner: {(hat, yön): çarpan}"""
    r = {h: (float(np.median(np.log(V[H == h] / np.maximum(20, P[H == h])))), float(np.mean([M[h, y] for y in set(Q[H == h].tolist())]))) for h in sorted(set(H.tolist()))}
    F, C = tarife_suresi(), {}
    for a in Y:
        L = [(x, (1 - abs(m - M[a])) ** 2) for h, (x, m) in r.items() if h != a[0]]
        g = sum(x * (1 - abs(m - M[a])) ** 2 for h, (x, m) in r.items() if h != a[0]) / (w + sum(b for _, b in L))
        o = (a[0], 3 - a[1])
        D = [math.log(d / T[k]) for k in (a, o) if k in T for d in F.get(k, []) if 6 < d < 4 * T[k] and d > 0.8 * T[k]]
        C[a] = math.exp(max(-0.2, min(0.75, (w * g + wt * sum(D)) / (w + wt * len(D)))))
    return C


KENDI = 4                                                   # bu kadar kendi seferi olan yön, "kendi kaydı var" sayılır


def ek_pay(S):
    """Kayıtlı gün sayısı azken paya eklenen belirsizlik (log)"""
    return 0.15 if len({s[0] for s in S}) < 4 else 0.0


def butun_hatlar(S, atla=(), K=None):
    """model.json içine giren parça: bütün hatların tabloları ve kaydı olmayan hattın yanılma payı. S boş yol süresine çevrilmiş olmalı."""
    Y = ag_yollari()
    M = {a: saat.merkez(y) for a, y in Y.items()}
    E, b = ek_seferler(Y)
    S = S + saat.duzle(E, M, K)
    Z = {a: Cizgi(y) for a, y in Y.items()}
    G = ogren(S, Z)
    P, V, H, Q, A, B, duz = hat_disarida(S, Z, Y)
    ham = {a: tablo(G, Z[a], y.uz) for a, y in Y.items()}
    sureler = {a: sure(ham[a], 0, y.uz) / 60 for a, y in Y.items()}
    C = duzeltme(P, V, H, Q, Y, M, sureler)
    D = duzeltme(P, V, H, Q, Y, M, {**sureler, **{a: b[0] for a, b in B.items()}})      # sınanan hattın kendi kaydı hiçbir yerde yok
    bilinen = {a: float(np.mean([q in G['kare'] for q in Z[a].kare])) for a in Y}
    kendi = collections.Counter((s[1], s[2]) for s in S)
    O = {}
    for a, y in Y.items():
        if a in atla:
            continue
        t = ham[a] * C[a] ** (1 - bilinen[a])
        O[f'{a[0]}-{a[1]}'] = yaz(kendi_tablo(S, a, t, y.uz) if kendi[a] >= 2 else t)
    # Sınama da aynı düzeltmeyle: hattın kendi kaydı ne tabloda ne çarpanda var
    P = P * np.array([D[h, y] ** (1 - B[h, y][1]) for h, y in zip(H.tolist(), Q.tolist())])
    kat = np.array([saat.carpan(*saat.an(t), M[h, y], K) for t, h, y in zip(A.tolist(), H.tolist(), Q.tolist())])
    r = np.log(np.maximum(15, V) / np.maximum(20, P))
    # İlk günlerde pay geniş tutulur: aynı saatin başka bir günde nasıl olacağını kayıtlar henüz bilmiyor
    ek = ek_pay(S)
    pay = paylar(r, P, hat_agirligi(H), ek)
    # Kendi kaydı olan hat: seferleri dışarıda bırakılarak ölçülür, payı daha dardır. Saatin etkisi de buradan (en çok ve en temiz örnek)
    kP, kV, kH, kA, kN = sefer_disarida(S, Z, Y)
    m = kN >= KENDI
    kr, kw = np.log(np.maximum(15, kV) / np.maximum(20, kP)), hat_agirligi(kH)
    kendiPay = paylar(kr[m], kP[m], kw[m], ek) if m.sum() > 500 else None
    saatPay = saatlik_pay(kr[m], kP[m], kw[m], kA[m], kH[m], ek) if m.sum() > 500 else None
    hata = {int(h): round(float(np.mean(np.abs(P[H == h] - V[H == h]) * kat[H == h]) / 60), 2) for h in sorted(set(H.tolist()))}
    duzHata = float(np.mean([np.mean(np.abs(duz[H == h] - V[H == h]) * kat[H == h]) / 60 for h in sorted(set(H.tolist()))]))
    from sefer import kayitlar
    kay = [(kayitlar(), os.path.join(KOK, 'veri'))] + [(ek_kayitlar(k), k) for k in ek_klasorler()]
    oran, yok = sefer_orani(kay, Y)
    ilk = ilk_durak(kay, Y, yok, b.bas)
    bilgi = dict(ek_sefer=len(E), hat=len({s[1] for s in S}), kare=len(G['kare']), kapsam=round(float(np.mean([q in G['kare'] for a in Y for q in Z[a].kare])), 3), hic_gorulmemis_hat_hata_dk=round(float(np.mean(list(hata.values()))), 2), ortalama_hizla_hata_dk=round(duzHata, 2), hat_hata_dk=hata, tutarlilik=tutarlilik(P, V, H, kat), tarifedeki_sefer=[g[0] for g in oran['genel']], canlida_gorulen=[g[1] for g in oran['genel']], ilk_durakta_bekleyen_varsa=ilk['var'], ilk_durakta_bekleyen_yoksa=ilk['yok'])
    return dict(genel=O, mer={f'{h}-{y}': int(round(v * 9)) for (h, y), v in M.items() if v >= 0.06}, genelYay=pay, **(dict(kendiYay=kendiPay, kendiEn=KENDI, yaySaat=saatPay) if kendiPay else {}), yapilan=oran, ilkDurak=ilk, basla={f'{h}-{y}': m for (h, y), m in sorted(b.bas.items())}, kayitli={f'{h}-{y}': n for (h, y), n in sorted(kendi.items()) if n >= 2}), bilgi


def tutarlilik(P, V, H, kat, tohum=5):
    """Söylenen ihtimal tutuyor mu? Gerçek seferlerin gerçek süresi, tahmini varıştan 8 dakika önce ile 16 dakika sonra arasında rastgele kalkan varsayılan bir trenle karşılaştırılır.
    Hatlar beş kümeye bölünür: bir kümedeki hatların ihtimali yalnızca öbür kümelerden öğrenilen yanılma payıyla hesaplanır, hattın kendi kaydı hiç kullanılmaz.
    Döner: aralik [[söylenen %, gerçekleşen %, deneme], ...], Brier puanı ve hep aynı ihtimal söylenseydi çıkacak Brier puanı. Her hattın ağırlığı eşittir."""
    r, hl, rng = np.log(np.maximum(15, V) / np.maximum(20, P)), sorted(set(H.tolist())), np.random.default_rng(tohum)
    if len(hl) < 10:
        return None
    rng.shuffle(hl)
    kume, ag = np.array([hl.index(h) % 5 for h in H]), np.array([1.0 / np.sum(H == h) for h in H])
    p, g = np.zeros(len(P)), np.zeros(len(P))
    for f in range(5):
        for lo, hi in ((0, 300), (300, 900), (900, 1e9)):
            a, b = (kume != f) & (P >= lo) & (P < hi), (kume == f) & (P >= lo) & (P < hi)
            if a.sum() < 60 or not b.sum():
                g[b] = np.nan
                continue
            i = np.argsort(r[a])
            c = np.cumsum(ag[a][i]) / ag[a].sum()
            q1, q5, q9 = (r[a][i][np.searchsorted(c, x)] for x in (0.1, 0.5, 0.9))
            tah, ger = P[b] * kat[b] / 60, V[b] * kat[b] / 60
            tren = tah * np.exp(q5) + rng.uniform(-8, 16, b.sum())
            x = np.log(np.maximum(0.1, tren) / tah) - q5
            z = np.where(x < 0, x / ((q5 - q1) / 1.2816), x / ((q9 - q5) / 1.2816))
            p[b], g[b] = [0.5 * (1 + math.erf(v / 2 ** 0.5)) for v in z], ger <= tren
    k = ~np.isnan(g)
    p, g, ag = p[k], g[k], ag[k] / ag[k].sum()
    O = []
    for lo, hi in ((0, 0.2), (0.2, 0.4), (0.4, 0.6), (0.6, 0.8), (0.8, 0.9), (0.9, 1.01)):
        b = (p >= lo) & (p < hi)
        if b.sum() > 50:
            O.append([round(100 * float(np.average(p[b], weights=ag[b]))), round(100 * float(np.average(g[b], weights=ag[b]))), int(b.sum())])
    o = float((ag * g).sum())
    return dict(aralik=O, brier=round(float((ag * (p - g) ** 2).sum()), 3), brier_sabit=round(o * (1 - o), 3))


DONEM = [(300, 540), (540, 960), (960, 1200), (1200, 1620)]       # sabah, gündüz, akşam trafiği, gece (dakika)


def _dk(t):
    return t.hour * 60 + t.minute + t.second / 60 + (1440 if t.hour < 3 else 0)


def _kalkis_ac(s):
    o, t = [], 0
    for p in s.split():
        f, _, n = p.partition('*')
        for _ in range(int(n or 1)):
            t += int(f)
            o.append(t)
    return o


def _turlar(kok):
    """Her hattın cevap alınan sorgu saatleri: {(gün, hat): [dakika]}. Sefer sayarken kaydın kesik olduğu yerler atlanır."""
    T = collections.defaultdict(list)
    for f in glob.glob(os.path.join(kok, '*', 'tur-*.csv*')):
        gun = os.path.basename(os.path.dirname(f))
        with (gzip.open(f, 'rt', encoding='utf-8') if f.endswith('.gz') else open(f, encoding='utf-8')) as d:
            for r in csv.DictReader(d):
                if r['durum'] == '200' and not (KESIM and r['saat'] > KESIM):
                    T[gun, int(r['hat'])].append(_dk(dt.datetime.strptime(r['saat'], '%Y-%m-%d %H:%M:%S')))
    return {k: sorted(v) for k, v in T.items()}


def sefer_orani(kaynaklar, Y):
    """Tarifedeki seferlerin kaçı canlı veride görüldü? Görülme: ilk duraktan 1 km ileriden geçen bir otobüs, kalkıştan 3 dk önce ile 12 dk sonra arasında.
    Görünmeyen sefer yapılmamış da olabilir, otobüsün konumu gelmiyor da olabilir; yolcu için ikisi de belirsizliktir.
    kaynaklar: [(konum sözlüğü, tur klasörü)]"""
    a = json.load(open(os.path.join(KOK, 'uygulama', 'ag.json'), encoding='utf-8'))
    genel, hatlar, yok = [[0, 0] for _ in DONEM], {}, []
    for T, kok in kaynaklar:
        tur = _turlar(kok)
        gecen = collections.defaultdict(list)
        for (gun, hat, oto), K in T.items():
            son = None
            for t, yon, e, b in sorted(K):
                y = Y.get((hat, yon))
                if y is None:
                    continue
                esik = min(1000.0, y.uz * 0.2)
                ayni = son and son[2] == yon and (t - son[0]).total_seconds() < 900
                s = y.yer(e, b, son[1] if ayni else None)
                if s is None:
                    continue
                if ayni and son[1] < esik <= s:
                    gecen[gun, hat, yon].append(_dk(t))
                elif not ayni and esik <= s < esik + 5000:
                    gecen[gun, hat, yon].append(_dk(t) - (s - esik) / 540)
                son = (t, s, yon)
        for (gun, hat), Q in tur.items():
            g = dt.date.fromisoformat(gun)
            tar = 3 if g.weekday() == 6 else 2 if g.weekday() == 5 else 1
            o = a['hat'].get(str(hat))
            if not o:
                continue
            for y in (1, 2):
                if str(y) not in o['y']:
                    continue
                k0 = o['k'][str(tar)]
                K = _kalkis_ac((o['k']['1'] if k0 == 1 else k0)[y - 1])
                C = sorted(gecen.get((gun, hat, y), []))
                for k in K:
                    ic = [q for q in Q if k - 6 <= q <= k + 15]
                    if len(ic) < 3 or ic[0] > k - 1 or ic[-1] < k + 12 or max(v - u for u, v in zip(ic, ic[1:])) > 5:
                        continue
                    i = next((i for i, (u, z) in enumerate(DONEM) if u <= k < z), None)
                    if i is None:
                        continue
                    aday = [c for c in C if k - 3 <= c <= k + 12]
                    h = hatlar.setdefault(f'{hat}-{y}', [[0, 0] for _ in DONEM])
                    h[i][0] += 1
                    genel[i][0] += 1
                    if aday:
                        C.remove(min(aday, key=lambda c: abs(c - k - 3)))
                        h[i][1] += 1
                        genel[i][1] += 1
                    else:
                        yok.append((gun, f'{hat}-{y}', f'{int(k) // 60 % 24:02d}.{int(k) % 60:02d}'))
    return dict(genel=genel, hat=hatlar), yok


ONCE = (1, 3, 5, 8)          # kalkıştan kaç dakika önce bakılıyor


def ilk_durak(kaynaklar, Y, yok, bas=None, cap=250.0):
    """Kalkıştan az önce ilk durakta otobüs duruyorsa sefer yapılıyor mu, durmuyorsa yapılıyor mu?
    Bekleme yeri her hatta ilk durak değil: bas {(hat, yön): metre} kalkış yerini söyler, ikisinden birinde duran sayılır.
    Duran otobüs servisin cevabında kalır ama kayda satır yazılmaz; bu yüzden her otobüsün son bilinen yeri (en çok 20 dakikalık) sayılır.
    Dönen: {'var': [[sefer, görülen], ...], 'yok': [...]}; sıra ONCE ile aynı"""
    a = json.load(open(os.path.join(KOK, 'uygulama', 'ag.json'), encoding='utf-8'))
    yoks, C = set(yok), {'var': [[0, 0] for _ in ONCE], 'yok': [[0, 0] for _ in ONCE]}
    for T, kok in kaynaklar:
        tur, H = _turlar(kok), collections.defaultdict(list)
        for (gun, hat, oto), K in T.items():
            H[gun, hat].append(sorted((_dk(t),) + tuple(xy(e, b)) for t, yon, e, b in K))
        for (gun, hat), Q in tur.items():
            g = dt.date.fromisoformat(gun)
            tar = 3 if g.weekday() == 6 else 2 if g.weekday() == 5 else 1
            o = a['hat'].get(str(hat))
            if not o:
                continue
            for y in (1, 2):
                yol = Y.get((hat, y))
                if str(y) not in o['y'] or yol is None:
                    continue
                Q0, k0 = [yol.P[0]] + ([yol.nokta(bas[hat, y])] if bas and (hat, y) in bas else []), o['k'][str(tar)]
                for k in _kalkis_ac((o['k']['1'] if k0 == 1 else k0)[y - 1]):
                    ic = [q for q in Q if k - 12 <= q <= k + 15]
                    if len(ic) < 5 or ic[0] > k - 8 or ic[-1] < k + 12 or max(v - u for u, v in zip(ic, ic[1:])) > 5:
                        continue
                    gor = (gun, f'{hat}-{y}', f'{int(k) // 60 % 24:02d}.{int(k) % 60:02d}') not in yoks
                    for i, x in enumerate(ONCE):
                        var = False
                        for L in H[gun, hat]:
                            j = bisect.bisect_right(L, (k - x, 1e9, 1e9)) - 1
                            var = var or (j >= 0 and L[j][0] >= k - x - 20 and any(math.hypot(L[j][1] - q[0], L[j][2] - q[1]) < cap for q in Q0))
                        c = C['var' if var else 'yok'][i]
                        c[0] += 1
                        c[1] += gor
    return C


def kalkis_sapmasi(S, kalkis):
    """İlk duraktan tarifeden kaç dakika sonra çıkılıyor: yüzde 10, 50, 90. kalkis(hat, yön, gün) -> dakikalar"""
    from sefer import gecis
    D = []
    for gun, h, y, _, n in S:
        g = gecis(n, 200, bosluk=400)
        if g is None or n[0][1] > 150:
            continue
        d = dt.datetime.fromtimestamp(g, dt.timezone(dt.timedelta(hours=3)))
        m = d.hour * 60 + d.minute + d.second / 60 - 0.5
        m += 1440 if m < 180 else 0
        K = kalkis(h, y, dt.date.fromisoformat(gun))
        if K:
            f = min((m - k for k in K), key=abs)
            if abs(f) < 12:
                D.append(f)
    return [round(float(v), 2) for v in np.quantile(D, [0.1, 0.5, 0.9])] if len(D) >= 20 else [0.5, 1.2, 2.5], len(D)


if __name__ == '__main__':
    from sefer import seferler
    Y = ag_yollari()
    S, _ = seferler(Y=Y)
    m, b = butun_hatlar(saat.duzle(S, {a: saat.merkez(y) for a, y in Y.items()}))
    print(b)
    print('canlıda görülen seferler', m['yapilan']['genel'], m['yapilan']['hat'])
    print('pay', m['genelYay'], '| tablo', len(m['genel']), 'yön,', sum(map(len, m['genel'].values())), 'harf')
