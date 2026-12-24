# Yetişir miyim?

Menemen'den geçen otobüsle İZBAN'a yetişip yetişemeyeceğini söyleyen uygulama.

**Android uygulaması:** https://barankaplan35.github.io/izmir-gecikme/indir/yetisir-miyim.apk

**Tarayıcıda:** https://barankaplan35.github.io/izmir-gecikme/

Otobüsün canlı yerine bakar, durağa ne zaman varacağını kendi modeliyle hesaplar, yürüyüşü ekler ve sonucu tren tarifesiyle karşılaştırır. İzlenen hatlar: 602, 748, 749, 800.

## Nasıl çalışıyor?

1. **Kayıt.** Belediyenin açık servisi otobüslerin yalnızca o anki yerini verir, geçmişi saklamaz. Bu depodaki bot konumları 30 saniyede bir okur ve gün boyu kaydeder (`bot/`, `veri/`).
2. **Model.** Kayıtlardan seferler çıkarılır, her yolun her 250 metresinin kaç saniyede geçildiği öğrenilir. Yanında küçük bir sinir ağı da eğitilir; ağ ancak görmediği günlerde daha iyi sonuç verirse kullanılır (`model/`). Eğitim her gece yenilenir.
3. **Uygulama.** Hesap telefonda yapılır, sunucu yoktur. Konum bilgisi telefondan çıkmaz (`uygulama/`).
4. **Android.** Aynı ekranlar uygulamanın içinden açılır. Ekran kapalıyken otobüsü izleyen, durağa yaklaşınca titreten kısım Kotlin ile yazıldı (`android/`). Belediyenin verisi ve izin verilirse telefonun GPS'i birlikte kullanılır.

Son ölçümler `model/sonuc.json` dosyasında ve uygulamanın Model sayfasında.

## Bilinmesi gerekenler

- Trenlerin canlı yeri yayınlanmıyor. Tren saatleri tarifeden gelir, geciken tren uygulamada görünmez.
- Belediyenin konum servisi yaklaşık dakikada bir yenilenir.
- Kayıt 24 Aralık 2026 akşamı başladı. Az gün varken tahminler de zayıftır.

## Veri biçimi

- `veri/<gün>/konum-*.csv`: saat, hat, otobüs, yön, enlem, boylam, çok. Son sütun 1 ise aynı otobüs o anda birden çok yerde görünmüştür.
- `veri/<gün>/tur-*.csv`: her sorgunun kaydı. Kayıtta boşluk olup olmadığı buradan anlaşılır.
- Saatler Türkiye saatidir. Gece 03.00'e kadarki seferler önceki güne yazılır.

Kişisel bilgi içermez.

## Denemeler

```
node test/sahte.mjs                                   # kayıt botu, sahte servisle
node test/denk.mjs                                    # Python ve telefon aynı sonucu veriyor mu
python3 test/durumlar.py /tmp                         # gece, servis kesintisi, konum izni, dar ekran
python3 test/ekran.py /tmp "2026-12-24 21:12:00"      # ekran görüntüleri
node test/ucret.mjs                                   # ücretler resmî hesaplayıcıyla aynı mı
node test/uyari.mjs                                   # inme uyarısı kaç dakika önce geliyor
```

Android uygulaması GitHub'da derlenir ve öykünücüde gerçek canlı otobüslerle denenir (`.github/workflows/android.yml`).

```
cd android && gradle testReleaseUnitTest assembleRelease
```

## Kaynaklar

Ücretler: İzmirim Kart tarifesi (1 Nisan 2026), ESHOT ve İZBAN ücret hesaplayıcıları (`sabit/ucret.json`). Otobüs, İZBAN ve metro verisi: İzmir Büyükşehir Belediyesi Açık Veri Portalı, https://acikveri.bizizmir.com (CC BY 4.0). Harita zemini: © OpenStreetMap katkıcıları (ODbL). Yazı tipi: Sofia Sans (SIL OFL 1.1).
