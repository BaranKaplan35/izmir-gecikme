# Yetişir miyim?

Evden kaçta çıkman gerektiğini söyleyen uygulama. Bütün İzmir: otobüs, İZBAN, metro, tramvay, vapur.

**Android uygulaması:** https://barankaplan35.github.io/izmir-gecikme/indir/yetisir-miyim.apk

**Tarayıcıda:** https://barankaplan35.github.io/izmir-gecikme/

Nereden nereye gideceğini ve kaçta orada olman gerektiğini yazarsın. Uygulama geriye doğru hesaplar: hangi otobüse bineceksin, evden kaçta çıkacaksın, otobüsten inince trene yürümeye vaktin kalıyor mu, kaçırırsan ne olur, İzmirim Kart'ında ne kadar olmalı. Otobüs yola çıkınca canlı yerine bakar ve saati ona göre kaydırır.

## Nasıl çalışıyor?

1. **Kayıt.** Belediyenin açık servisi otobüslerin yalnızca o anki yerini verir, geçmişi saklamaz. Bu depodaki botlar 90 hattın konumlarını gün boyu kaydeder (`bot/`, `veri/`, `kayit2` ve `kayit3` dalları).
2. **Model.** Kayıtlardan seferler çıkarılır, yolun her 250 metresinin kaç saniyede geçildiği öğrenilir. Hiç kaydı olmayan hatlar için model yolu öğrenir: aynı sokaktan geçen öbür otobüslerin hızını kullanır (`model/genel.py`); resmî tarifedeki ilk ve son kalkışların farkı da hattın süresine ipucu verir. Günün saatine göre yavaşlama ilk günlerde TomTom'un İzmir verisinden gelen bir ön bilgidir, kayıt biriktikçe ölçülen değer onun yerini alır (`model/saat.py`). Yanında küçük bir sinir ağı da eğitilir; ağ ancak görmediği günlerde daha iyi sonuç verirse kullanılır. Eğitim her gece yenilenir.
3. **Yolculuk planı.** 448 hat, 11.910 durak, İZBAN, metro, tramvay ve vapur tek ağda aranır (RAPTOR yöntemi, `uygulama/js/plan.js`). Bulunan her yolculuk 240 kez denenir: otobüs biraz erken, biraz geç gelirse, aktarma kaçarsa ne olur? Yetişme ihtimali buradan çıkar. Kalkışa az kala ilk durağa bakılır: orada otobüs beklemiyorsa sefer yapılmayabilir ve uygulama bunu söyler (`model/genel.py`, `ilk_durak`).
4. **Uygulama.** Hesabın tamamı telefonda yapılır, sunucu yoktur. Konum ve kayıtlı yerler telefondan çıkmaz (`uygulama/`).
5. **Android.** Aynı ekranlar uygulamanın içinden açılır. Çıkma vaktinde ve ineceğin durağa yaklaşınca ekran kapalıyken haber veren kısım Kotlin ile yazıldı (`android/`).

Son ölçümler `model/sonuc.json` dosyasında ve uygulamanın Model sayfasında.

## Bilinmesi gerekenler

- Trenlerin canlı yeri yayınlanmıyor. Tren, metro, tramvay ve vapur saatleri tarifeden gelir; gecikirlerse uygulama bunu göremez.
- Belediyenin konum servisi yaklaşık dakikada bir yenilenir.
- Servis bazı saatlerde 17 geçe başlayıp beş ile yedi dakika hiç cevap vermiyor; 24 Aralık akşamı ve 25 Aralık sabahı kayıtlarında her saat böyle. Uygulama o sürede son bilinen yerden devam eder ve bunu söyler.
- Servis çoğu otobüs için aynı anda birden çok yer verir: biri otobüsün kendisi, öbürleri garajda ya da önceki görevde donup kalmış eski yerler. Kıpırdayan yer alınır (`TekYer`, `uygulama/js/hesap.js`; kayıtlar için `tek_yer`, `model/sefer.py`). 25 Aralık sabahı 20 hatta 1.093 otobüsün 843'ü böyleydi, 827'sinin gerçek yeri bulundu; durak servisiyle 60 karşılaştırmanın 58'i tuttu (`test/canli.mjs`).
- Durağa yaklaşanları veren servis bir otobüsü içindeki üç cihazın numarasıyla üç kez yazabilir. 22500 ile 22999 arasındaki numaralar ikinci ve üçüncü cihazdır, sayılmaz.
- Yer adları (hastane, okul, AVM, kurum, mahalle) OpenStreetMap'ten gelir; orada olmayan yer aramada çıkmaz.
- Kayıt 24 Aralık 2026 akşamı dört hatla başladı, 25 Aralık'ta 90 hatta çıktı. Az gün varken tahminler de zayıftır.
- Durakların hangi yöne ait olduğu güzergâhtan hesaplanıyor. ESHOT'un sırasını yayınladığı 27 hatta kesinlik yüzde 98.
- Metro ve tramvayda istasyon arası süre mesafeden hesaplanan yaklaşık değerdir.

## Veri biçimi

- `veri/<gün>/konum-*.csv`: saat, hat, otobüs, yön, enlem, boylam, çok. Son sütun 1 ise aynı otobüs o anda birden çok yerde görünmüştür. `kayit2` ve `kayit3` dallarındaki dosyalar aynı biçimdedir, sıkıştırılmıştır.
- `veri/<gün>/tur-*.csv`: her sorgunun kaydı. Kayıtta boşluk olup olmadığı buradan anlaşılır.
- Saatler Türkiye saatidir. Gece 03.00'e kadarki seferler önceki güne yazılır.

Kişisel bilgi içermez.

## Denemeler

```
node test/plan.mjs                                    # planlayıcı: bağımsız yavaş aramayla ve ileri-geri tutarlılıkla
node test/ucret.mjs                                   # ücretler resmî hesaplayıcıyla aynı mı
node test/denk.mjs                                    # Python ve telefon aynı sonucu veriyor mu
node test/uyari.mjs                                   # inme uyarısı kaç dakika önce geliyor
python3 model/genel.py                                # hiç görülmemiş hatta hata
node test/sahte.mjs                                   # kayıt botu, sahte servisle
node test/sahte-servis.mjs 8787 "2026-12-25 12:00:00" # belediye servisinin sahtesi, gece denemek için
node test/ekler.mjs                                   # durak adlarının Türkçe ekleri
node test/yer.mjs                                     # yer araması: hastane, okul, AVM; yazım yanlışları; buraya ne geliyor
node test/canli.mjs                                   # servisin gerçek cevaplarında otobüsün gerçek yeri
python3 test/ekran3.py /tmp                           # ekran görüntüleri
```

Android uygulaması GitHub'da derlenir; çıkma ve inme uyarıları öykünücüde baştan sona denenir (`.github/workflows/android.yml`).

```
cd android && gradle testReleaseUnitTest assembleRelease
```

## Kaynaklar

Ücretler: İzmirim Kart tarifesi (1 Nisan 2026) ve aktarma kuralları, ESHOT ve İZBAN ücret hesaplayıcıları (`sabit/ucret.json`). Otobüs, İZBAN, metro, tramvay ve vapur verisi: İzmir Büyükşehir Belediyesi Açık Veri Portalı, https://acikveri.bizizmir.com (CC BY 4.0). Harita zemini, ilçe sınırları ve yer adları: © OpenStreetMap katkıcıları (ODbL). Yazı tipi: Sofia Sans (SIL OFL 1.1). Arama yöntemi: Delling, Pajor ve Werneck, "Round-Based Public Transit Routing", 2012.
