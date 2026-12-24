"""Kaydını tutmadığımız hatlar için de varış süresi: hattı değil, yolu öğrenir.

Kayıtlı seferlerin geçtiği her 200 metrelik yol karesinin hızı yönüyle birlikte tutulur; aynı yoldan geçen başka hat bu hızı kullanır.
Hiç kayıt olmayan yolda süre, mesafe, durak sayısı ve dönüşlerden hesaplanır; bu üç katsayı da kayıtlardan öğrenilir.
Çıktı: her hattın her yönü için 250 metrelik parçaların süresi, uygulama/model.json içindeki "genel" alanı.

Kullanım: python3 model/genel.py            (sınama)
"""
import collections, csv, glob, gzip, json, math, os
import datetime as dt
import numpy as np
from sefer import KOK, Yol, yollar, xy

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
    """kayit2 dalındaki sıkıştırılmış dosyalar"""
    T = collections.defaultdict(list)
    for f in sorted(glob.glob(os.path.join(kok, '*', 'konum-*.csv.gz'))):
        gun = os.path.basename(os.path.dirname(f))
        with gzip.open(f, 'rt', encoding='utf-8') as d:
            for r in csv.DictReader(d):
                if r['cok'] != '1':
                    T[gun, int(r['hat']), int(r['otobus'])].append((dt.datetime.strptime(r['saat'], '%Y-%m-%d %H:%M:%S'), 1 if r['yon'] == '1' else 2, float(r['enlem']), float(r['boylam'])))
    return T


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


if __name__ == '__main__':
    from sefer import seferler, gecis
    Y = ag_yollari()
    S, _ = seferler(Y={a: y for a, y in Y.items()})
    HAT = sorted({s[1] for s in S})
    Z = {a: Cizgi(y) for a, y in Y.items() if a[0] in HAT}
    print('sefer', len(S), 'hat', HAT)
    G = ogren(S, Z)
    print('katsayılar: metre %.4f sn, durak %.1f sn, dönüş %.1f sn/radyan; kare %d' % (*G['k'], len(G['kare'])))
    # Bir hattı eğitimden çıkarıp yalnızca öbürlerinden öğrenilenle tahmin et
    for h in HAT:
        g = ogren([s for s in S if s[1] != h], Z)
        E, B = [], []
        for _, hh, y, _, n in S:
            if hh != h:
                continue
            T = tablo(g, Z[h, y], Y[h, y].uz)
            for i in range(0, len(n) - 2, 2):
                if n[-1][1] - n[i][1] > 1500:
                    p, v = sure(T, n[i][1], n[-1][1]), n[-1][0] - n[i][0]
                    E.append((p - v) / 60), B.append(((n[-1][1] - n[i][1]) * 0.13 - v) / 60)
        kapsam = np.mean([q in g['kare'] for y in (1, 2) if (h, y) in Z for q in Z[h, y].kare])
        print('hat', h, 'hiç görmeden: ortalama hata %.2f dk (yanlılık %+.2f), sabit hızla %.2f dk | yolunun %%%d kısmı başka hatlardan biliniyor' % (np.mean(np.abs(E)), np.mean(E), np.mean(np.abs(B)), 100 * kapsam))
