# İzmir Gecikme

Menemen'den geçen otobüslerin gerçek konumlarını kaydeder. Amaç, "bu otobüsle gidersem trene yetişir miyim?" sorusuna tarifeden daha doğru cevap verebilmek.

- **İzlenen hatlar:** 602, 748, 749, 800 (`hatlar.json`)
- **Sıklık:** 30 saniyede bir okunur, yalnızca yeri değişen otobüs yazılır.
- **`veri/<gün>/konum-*.csv`:** saat, hat, otobüs, yön, enlem, boylam, çok. Son sütun 1 ise aynı otobüs o anda birden çok yerde görünmüştür.
- **`veri/<gün>/tur-*.csv`:** her sorgunun kaydı. Kayıtta boşluk olup olmadığı buradan anlaşılır.
- Saatler Türkiye saatidir. Gece 03.00'e kadarki seferler önceki güne yazılır.

Kişisel bilgi içermez.

**Veri kaynağı:** İzmir Büyükşehir Belediyesi Açık Veri Portalı, https://acikveri.bizizmir.com

Deneme: `node test/sahte.mjs`
