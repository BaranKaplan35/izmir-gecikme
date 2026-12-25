"""Konum kayıtlarından seferleri çıkarır.

Bir sefer: bir otobüsün bir yönde ilk duraktan son durağa gidişi, (saat, yol boyunca metre) noktaları olarak.
Uygulamadaki js/hesap.js ile aynı kuralları kullanır; güzergâh ve durak bilgisi uygulama/veri.json dosyasından gelir.
"""
import bisect, csv, glob, gzip, json, math, os, collections
import datetime as dt

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Q = math.pi / 180
R = 6371000.0


def xy(e, b):
    return ((b - 27.08) * Q * R * math.cos(38.55 * Q), (e - 38.6) * Q * R)


class Yol:
    """Bir hattın bir yönü: güzergâh, duraklar, aktarma noktaları."""

    def __init__(self, hat, yon, z):
        g = z['guz']
        self.hat, self.yon, self.son = int(hat), int(yon), z['son']
        self.P = [xy(g[i] / 1e5, g[i + 1] / 1e5) for i in range(0, len(g), 2)]
        self.C = [0.0]
        for a, b in zip(self.P, self.P[1:]):
            self.C.append(self.C[-1] + math.dist(a, b))
        self.uz = self.C[-1]
        self.durak = z['durak']
        self.aktarma = z['aktarma']

    def degen(self, e, b, lim=150):
        """Noktanın yola değdiği yerler: [(uzaklık, yol boyunca metre)]"""
        x, y = xy(e, b)
        O = []
        for i in range(len(self.P) - 1):
            ax, ay = self.P[i]
            bx, by = self.P[i + 1]
            dx, dy = bx - ax, by - ay
            L = dx * dx + dy * dy
            if not L:
                continue
            u = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / L))
            d = math.hypot(x - ax - u * dx, y - ay - u * dy)
            if d < lim:
                O.append((d, self.C[i] + u * math.sqrt(L)))
        return O

    def nokta(self, s):
        """Yol boyunca s metredeki nokta"""
        i = max(0, min(len(self.P) - 2, bisect.bisect_right(self.C, s) - 1))
        u = max(0.0, min(1.0, (s - self.C[i]) / ((self.C[i + 1] - self.C[i]) or 1)))
        return self.P[i][0] + (self.P[i + 1][0] - self.P[i][0]) * u, self.P[i][1] + (self.P[i + 1][1] - self.P[i][1]) * u

    def yer(self, e, b, onceki=None):
        """Yol boyunca metre. Yol kendine yaklaşıyorsa (Menemen'deki halka gibi) önceki yere göre seçer."""
        O = self.degen(e, b)
        if not O:
            return None
        en = min(O)[0]
        if onceki is not None:
            ileri = [o for o in O if o[0] < en + 40 and onceki - 150 <= o[1] <= onceki + 6000]
            if ileri:
                yakin = min(ileri)[0]
                return min((o for o in ileri if o[0] < yakin + 25), key=lambda o: abs(o[1] - onceki))[1]
        return min(O)[1]


def yollar():
    v = json.load(open(os.path.join(KOK, 'uygulama', 'veri.json')))
    return {(int(h), int(y)): Yol(h, y, z) for h, o in v['hat'].items() for y, z in o['yon'].items()}


def tek_yer(K):
    """Servis bazı otobüsler için aynı anda birden çok yer verir: biri otobüsün kendisi, öbürleri garajda ya da önceki görevde donup kalmış eski yerler.
    Donuk yerler hiç kıpırdamaz ve kayda yalnızca kayıt başlarken bir kez girer. Bu yüzden aynı anda gelen satırlardan, otobüsün sonraki yerine
    makul bir hızla bağlanan alınır; hiçbiri bağlanmıyorsa o an atlanır.
    K: saat sırasında [(saat, yön, enlem, boylam, cok)] -> [(saat, yön, enlem, boylam)]"""
    if not any(k[4] for k in K):
        return [k[:4] for k in K]
    O, i, son = [], 0, None
    while i < len(K):
        j = i
        while j < len(K) and K[j][0] == K[i][0]:
            j += 1
        A, G = K[i:j], None
        if len(A) > 1:                                   # sonraki tek satır, otobüsün gerçekten gittiği yerdir
            z = j
            while z < len(K) and (z + 1 < len(K) and K[z + 1][0] == K[z][0] or K[z - 1][0] == K[z][0]):
                z += 1
            hedef = K[z] if z < len(K) else son
            if hedef is not None:
                sn = abs((hedef[0] - A[0][0]).total_seconds())
                d, k = min((math.dist(xy(a[2], a[3]), xy(hedef[2], hedef[3])), n) for n, a in enumerate(A))
                if d < max(600.0, sn * 33):
                    G = A[k]
        else:
            G = A[0]
        if G is not None:
            O.append(G[:4])
            son = G
        i = j
    return O


KESIM = os.environ.get('KAYIT_SON')        # "2026-12-25 09:25": geçmişe dönük sınamada bu andan sonraki satırlar hiç okunmaz


def oku_satir(T, gun, r):
    if KESIM and r['saat'] > KESIM:
        return
    T[gun, int(r['hat']), int(r['otobus'])].append((dt.datetime.strptime(r['saat'], '%Y-%m-%d %H:%M:%S'), 1 if r['yon'] == '1' else 2, float(r['enlem']), float(r['boylam']), r['cok'] == '1'))


def kayitlar(kok=None):
    """Bütün konum dosyaları: {(gün, hat, otobüs): [(saat, yön, enlem, boylam)]}"""
    T = collections.defaultdict(list)
    for f in sorted(glob.glob(os.path.join(kok or os.path.join(KOK, 'veri'), '*', 'konum-*.csv*'))):
        gun = os.path.basename(os.path.dirname(f))
        with (gzip.open(f, 'rt', encoding='utf-8') if f.endswith('.gz') else open(f, encoding='utf-8')) as d:
            for r in csv.DictReader(d):
                oku_satir(T, gun, r)
    return {k: tek_yer(sorted(v)) for k, v in T.items()}


def _bol(Y, T, bilgi):
    """Kayıtları seferlere böler: [(gün, hat, yön, otobüs, [(saniye damgası, metre)])]; başta ve sonda bekleme henüz atılmamış"""
    S = []
    for (gun, hat, oto), kay in sorted(T.items()):
        kay.sort()
        par, son = [], None      # son: (saat, metre, yön)
        for t, yon, e, b in kay:
            bilgi['konum'] += 1
            y = Y.get((hat, yon))
            if y is None:
                continue
            ayni = son and son[2] == yon and (t - son[0]).total_seconds() < 900
            m = y.yer(e, b, son[1] if ayni else None)
            if m is None:
                bilgi['yoldan uzak'] += 1
                continue
            if ayni:
                sure, fark = (t - son[0]).total_seconds(), m - son[1]
                if fark > max(600.0, sure * 33):        # saniyede 33 metreden hızlı: GPS sıçraması
                    bilgi['sıçrama'] += 1
                    continue
                if fark < -400:
                    ayni = False                         # başa dönmüş: yeni sefer
                elif fark < 0:
                    m = son[1]
            if not ayni:
                par.append((yon, []))
            par[-1][1].append((t.timestamp(), m))
            son = (t, m, yon)
        for sira, (yon, n) in enumerate(par):
            # Son durağa varış: otobüs varınca yönü değişiyor. Karşı yönün ilk kaydı başlangıca yakınsa o an varmış demektir.
            uz = Y[hat, yon].uz
            if sira + 1 < len(par) and par[sira + 1][0] != yon and par[sira + 1][1]:
                t1, m1 = par[sira + 1][1][0]
                if m1 < 500 and n[-1][1] > uz - 1800 and 0 < t1 - n[-1][0] < 600:
                    n = n + [(t1, uz)]
            S.append((gun, hat, yon, oto, n))
    return S


def kalkis_yeri(S, en_az=4):
    """Otobüs her yerde ilk durakta beklemiyor: bazı hatlarda duraktan 200-500 metre ileride, dönüş yerinde duruyor. Orada geçen süre yolculuk değildir.
    Seferlerin en az dörtte birinde aynı yerde (150-1000 m arası) üç dakikadan uzun durulmuşsa kalkış yeri orasıdır. Dönen: {(hat, yön): metre}"""
    N, D = collections.Counter(), collections.defaultdict(list)
    for _, h, y, _, n in S:
        if n[-1][1] - n[0][1] < 1500 or n[0][1] > 600:
            continue
        N[h, y] += 1
        i = 0
        while i < len(n) - 1 and n[i][1] < 1000:
            j = i
            while j + 1 < len(n) and n[j + 1][1] - n[i][1] < 80:
                j += 1
            if j + 1 < len(n) and n[i][1] >= 100 and n[j + 1][0] - n[i][0] > 240 and n[j + 1][0] - n[j][0] < 420:
                D[h, y].append(n[j][1])
                break
            i = max(i + 1, j)
    return {a: int(round(min(1000.0, float(sorted(L)[int(len(L) * 0.8)]) + 40))) for a, L in D.items() if len(L) >= en_az and len(L) >= 0.25 * N[a]}


def seferler(kok=None, Y=None, T=None, bas=None):
    """[(gün, hat, yön, otobüs, [(saniye damgası, metre)])]; duran, geri giden ve yoldan çıkan kayıtlar ayıklanmış.
    bas: {(hat, yön): kalkış yeri}; verilmezse aynı kayıttan bulunur"""
    Y = Y or yollar()
    S, bilgi = [], collections.Counter()
    H = _bol(Y, T if T is not None else kayitlar(kok), bilgi)
    if bas is None:
        bas = kalkis_yeri(H)
    bilgi.bas = bas
    for gun, hat, yon, oto, n in H:
        uz, b0 = Y[hat, yon].uz, bas.get((hat, yon), 150)
        # İlk durakta beklenen süreyi at: kalkış, bekleme yerindeki son kayıttır
        i = 0
        while i + 1 < len(n) and n[i + 1][1] < b0:
            i += 1
        # Son durağa varınca bekleneni at: son 250 metreye girdikten sonra en çok iki buçuk dakika sayılır
        z = next((j for j in range(i, len(n)) if n[j][1] > uz - 250), len(n) - 1)
        g = n[z][0]
        while z + 1 < len(n) and n[z + 1][0] - g <= 150:
            z += 1
        n = n[i:z + 1]
        if len(n) >= 3 and n[-1][1] - n[0][1] > 1500:
            S.append((gun, hat, yon, oto, n))
            bilgi['sefer'] += 1
    return S, bilgi


def gecis(n, m, bosluk=240):
    """Seferin yol boyunca m metresine vardığı an; iki kayıt arası çok açıksa None."""
    for (t0, s0), (t1, s1) in zip(n, n[1:]):
        if s0 <= m <= s1 and s1 > s0:
            if t1 - t0 > bosluk:
                return None
            return t0 + (t1 - t0) * (m - s0) / (s1 - s0)
    return None


if __name__ == '__main__':
    Y = yollar()
    S, b = seferler(Y=Y)
    print(dict(b))
    tam = collections.defaultdict(list)
    for gun, hat, yon, oto, n in S:
        y = Y[hat, yon]
        if n[0][1] < 300 and n[-1][1] > y.uz - 900:
            tam[hat, yon].append((n[-1][0] - n[0][0]) / 60)
    for k in sorted(tam):
        v = sorted(tam[k])
        print(k, Y[k].son, 'tam sefer', len(v), 'dakika', [round(x) for x in v])
    # Menemen İzban durağında inmek kaç dakika kazandırıyor?
    for h in (748, 749):
        y = Y[h, 1]
        a = [d for d in y.durak if d[1] == 'Menemen İzban'][0][2]
        z = [d for d in y.durak if d[1].startswith('Menemen Aktarma')][0][2]
        f = []
        for gun, hat, yon, oto, n in S:
            if (hat, yon) == (h, 1):
                p, q = gecis(n, a), gecis(n, z - 60)
                if p and q:
                    f.append((q - p) / 60)
        print(h, 'Menemen İzban -> Aktarma Merkezi', round(z - a), 'm,', [round(x, 1) for x in f], 'dk')
