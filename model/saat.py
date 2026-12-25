"""Günün saati: trafik, otobüsü hangi saatte ne kadar yavaşlatıyor?

Kayıt gece başladığı için gündüzün yavaşlığı ilk günlerde ölçülemez. O zamana kadar ön bilgi kullanılır: TomTom'un 2025 İzmir verisinde
10 kilometre ortalama 23, yoğun saatte yaklaşık 26-30 dakika sürüyor (https://www.tomtom.com/traffic-index/city/izmir/). Otobüsün durakta
geçen süresi trafikle uzamadığından otobüs çarpanı arabanınkinden küçük tutuldu. Kayıt biriktikçe ölçülen çarpan ön bilginin yerini alır (ogren).

Modelin bütün tabloları "boş yol" süresidir: kayıtlar eğitimden önce o saatin çarpanına bölünür (duzle), telefon tahminde yeniden çarpar.
"""
import datetime as dt, functools, math
import numpy as np
from sefer import xy

ORTA, YARI = xy(38.43, 27.14), 13000.0                      # şehir içi: Halkapınar çevresinde 13 km
CEVRE = 0.35                                                # çevre ilçede yavaşlama şehir içindekinin üçte biri kadar
ON = {'1': [(300, 1.0), (390, 1.02), (430, 1.12), (470, 1.30), (540, 1.28), (600, 1.18), (930, 1.20), (1020, 1.42), (1065, 1.50), (1125, 1.50), (1200, 1.18), (1260, 1.05), (1320, 1.0)],
      '2': [(420, 1.0), (600, 1.08), (780, 1.20), (1140, 1.22), (1230, 1.10), (1290, 1.02), (1320, 1.0)],
      '3': [(480, 1.0), (660, 1.05), (840, 1.14), (1140, 1.15), (1230, 1.06), (1290, 1.0)]}
SAAT = {g: dict(dk=[a for a, _ in L], m=[f for _, f in L], c=[round(1 + (f - 1) * CEVRE, 3) for _, f in L]) for g, L in ON.items()}
TR = dt.timezone(dt.timedelta(hours=3))


@functools.lru_cache(maxsize=None)
def merkez(y):
    """Yolun ne kadarı şehir içinde, 0-1"""
    return float(np.mean([math.hypot(p[0] - ORTA[0], p[1] - ORTA[1]) < YARI for p in y.P]))


def carpan(dk, gun, m, S=None):
    q = (S or SAAT)[str(gun)]
    c = float(np.interp(dk, q['dk'], q['c']))
    return c + (float(np.interp(dk, q['dk'], q['m'])) - c) * m


def an(t):
    """Saniye -> (günün dakikası, gün türü); gece 03.00'e kadarki saatler önceki güne sayılır"""
    d = dt.datetime.fromtimestamp(t, TR)
    dk, h = d.hour * 60 + d.minute + d.second / 60, d.weekday()
    if dk < 180:
        dk, h = dk + 1440, (h + 6) % 7
    return dk, 3 if h == 6 else 2 if h == 5 else 1


def duzle(S, M, K=None):
    """Seferlerin sürelerini boş yola çevirir"""
    O = []
    for g, h, y, o, n in S:
        m, N = M.get((h, y), 0.0), [n[0]]
        for (t0, _), (t1, s1) in zip(n, n[1:]):
            N.append((N[-1][0] + (t1 - t0) / carpan(*an((t0 + t1) / 2), m, K), s1))
        O.append((g, h, y, o, N))
    return O


def ogren(kalan, on=SAAT, w=30.0):
    """kalan: [(dakika, gün türü, merkez, log(gerçek / tahmin))], sefer başına bir satır; tahmin ön bilginin çarpanını da içerir.
    İki adım: önce gündüzün tamamı ön bilgiden ne kadar yavaş (bütün dilimlerin ortak kayması), sonra her dilimin kendi farkı.
    Ortak kayma, hiç kaydı olmayan dilimlere de (ilk günlerde akşam trafiği, hafta sonu) taşınır. Dilimler kendi seferleri kadar ondan ayrılır:
    30 sefer varsa ölçülen farkın yarısı alınır. Gece (21.00 sonrası) sıfır noktasıdır."""
    Y = {g: {k: list(v) for k, v in q.items()} for g, q in on.items()}
    taban = [r for d, g, m, r in kalan if d >= 1260]
    t0 = float(np.median(taban)) if len(taban) >= 10 else 0.0
    gunduz = lambda d: max(0.0, min(1.0, (1290 - d) / 90))
    for ad, ag in (('m', lambda m: m), ('c', lambda m: 1 - m)):
        O = {}
        for g, q in on.items():
            for i, d in enumerate(q['dk']):
                L = [(r - t0, ag(m) * max(0.0, 1 - abs(x - d) / 75)) for x, gg, m, r in kalan if str(gg) == g]
                W = sum(b for _, b in L)
                if W > 1 and d < 1290:
                    O[g, i] = (sum(a * b for a, b in L) / W, W / (W + w), gunduz(d))
        T = sum(a * f for _, a, f in O.values())
        ortak = sum(r * a for r, a, f in O.values() if f == 1) / (T + 0.5) if O else 0.0
        for g, q in Y.items():
            for i, d in enumerate(q['dk']):
                r, a, _ = O.get((g, i), (0.0, 0.0, 0.0))
                k = ortak * gunduz(d)
                q[ad][i] = round(max(0.85, min(2.4, q[ad][i] * math.exp(k + (r - k) * a))), 3)
    return Y
