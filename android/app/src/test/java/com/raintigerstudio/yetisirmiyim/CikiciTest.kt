package com.raintigerstudio.yetisirmiyim

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.exp
import kotlin.math.min

/** Çıkma uyarısı: otobüs vaktinde, geç ya da erken geldiğinde kişi durakta ne kadar bekler, otobüsü kaçırır mı? */
class CikiciTest {
    private val model = Model(JSONObject(dosya("uygulama/model.json").readText()))
    private val hatlar = JSONArray(dosya("android/app/build/hatlar.json").readText())

    private class Sonuc(val bekleme: Double, val yalnizTarife: Double, val hazirlik: Boolean, val bindi: Boolean, val no: Int, val yokHaberi: Boolean, val cikti: Boolean, val yol: Double, val bosHaberi: Boolean, val varHaberi: Boolean)

    /** gecikme: ilk duraktan kaç dakika geç çıktığı, hiz: yolda modelin kaç katı sürede gittiği */
    private fun dene(h: JSONObject, gecikme: Double, hiz: Double, sus: Boolean = false, olu: Boolean = false, kesik: Boolean = false, bos: Boolean = false): Sonuc {
        val hat = h.getInt("hat"); val yon = h.getInt("yon"); val k = "$hat-$yon"
        val m = model.ile(k, h.getJSONObject("yol"))
        val s = h.getDouble("bin")
        val nokta = h.getJSONArray("nokta")
        val kalkis = 1_798_200_000_000L
        val yuru = 6.0
        val t0 = m.sure(k, 0.0, s)
        val pay = m.varis(k, kalkis, 0.0, s, null)
        val plan = kalkis + ((1.2 * 60 + pay.orta) * 1000).toLong()
        val cik = kalkis + (maxOf(0.0, pay.en) * 1000).toLong() - ((yuru + 1) * 60_000).toLong()
        val gercek = kalkis + ((gecikme * 60 + t0 * hiz) * 1000).toLong()                    // otobüsün durağa gerçekten vardığı an
        val c = Cikici(CikIstek(JSONObject().put("cik", cik).put("kalk", plan).put("ad", "$hat").put("durak", "Durak").put("yuru", yuru).put("var", "13.12").put("nereye", "İş").put("hat", hat).put("yon", yon).put("s", s).put("kalkis", kalkis).put("yol", h.getJSONObject("yol"))), model, cik - 2_400_000)
        // Otobüsün o andaki yeri; servis dakikada bir yeniler
        fun yer(t: Long): Double { val g = (t - kalkis) / 1000.0 - gecikme * 60; if (g <= 0) return 0.0; var a = 0.0; var z = nokta.length() * 100.0; repeat(24) { val o = (a + z) / 2; if (m.sure(k, 0.0, o) * hiz < g) a = o else z = o }; return a }
        var t = cik - 2_400_000
        var cikti = 0L
        var hazir = false
        var bindi = false
        var yok = false
        var bosHaberi = false
        var varHaberi = false
        while (t < gercek + 1_500_000) {
            // kesik: otobüs kalkmadan az önce internet gidiyor, duraktan geçtikten iki dakika sonra geliyor
            if ((t / 10_000) % 2 == 0L && !olu && !(kesik && t > kalkis - 60_000 && t < gercek + 120_000)) {
                val g = t / 60_000 * 60_000
                val x = yer(g)
                val a = JSONArray()
                // Bir önceki ve bir sonraki sefer de yolda: karışmamalı
                // Kendi otobüsümüz kalkmadan ilk durakta bekler; bos denirse beklemez
                for ((id, fark) in listOf(11 to -30, 22 to 0, 33 to 30)) { val q = if (fark == 0) x else yer(g - fark * 60_000L); if ((q > 0 || (fark == 0 && !bos && g > kalkis - 540_000)) && !(sus && fark == 0)) { val p = nokta.getJSONArray(min(nokta.length() - 1, (q / 100).toInt())); a.put(JSONObject().put("OtobusId", id).put("Yon", if (yon == 1) 1 else 0).put("KoorX", p.getDouble(0)).put("KoorY", p.getDouble(1))) } }
                c.belediye(a, t)
            }
            val d = c.hesapla(t)
            d.uyari?.let { if (it.metin.startsWith("İlk durakta") || it.metin.contains("ne ilk durakta")) bosHaberi = true; if (it.metin.contains("ilk durakta bekliyor")) varHaberi = true; if (it.baslik.startsWith("Şimdi")) cikti = t else if (it.baslik.endsWith("görünmüyor")) yok = true else hazir = true }
            if (d.bitti) { bindi = d.bindi; break }
            t += 10_000
        }
        val durakta = cikti + (yuru / 1.13 * 60_000).toLong()
        return Sonuc((gercek - durakta) / 60_000.0, (gercek - (cik + (yuru / 1.13 * 60_000).toLong())) / 60_000.0, hazir, bindi, c.no, yok, cikti > 0, t0 / 60, bosHaberi, varHaberi)
    }

    @Test fun beklemeler() {
        val durumlar = listOf("vaktinde" to (0.8 to 1.0), "8 dk geç kalkıyor" to (8.0 to 1.0), "yolda yavaş" to (1.0 to exp(0.3)), "yolda hızlı" to (0.2 to exp(-0.18)))
        for ((ad, d) in durumlar) {
            val b = ArrayList<Sonuc>()
            for (i in 0 until hatlar.length()) b.add(dene(hatlar.getJSONObject(i), d.first, d.second))
            val w = b.map { it.bekleme }.sorted(); val u = b.map { it.yalnizTarife }.sorted()
            println("Çıkma uyarısı, %s: durakta bekleme ortanca %.1f dk (yalnız tarifeyle %.1f), en çok %.1f, kaçıran %d/%d, hazırlık haberi %d, bindi sayılan %d".format(ad, w[w.size / 2], u[u.size / 2], w.last(), w.count { it < 0 }, w.size, b.count { it.hazirlik }, b.count { it.bindi && it.no == 22 }))
            assertTrue("$ad: çok kaçırıyor", w.count { it < -0.2 } <= w.size * 0.1)
            // Durak hattın başına yakınsa evden çıkarken otobüs daha kalkmamıştır, gecikmesi bilinemez. Uzaksa çıkış otobüse göre kaymalı.
            val uzak = b.filter { it.yol > 13 }.map { it.bekleme }.sorted(); val uzakT = b.filter { it.yol > 13 }.map { it.yalnizTarife }.sorted()
            println("   ilk duraktan 13 dakikadan uzak ${uzak.size} durakta: bekleme ortanca %.1f dk (yalnız tarifeyle %.1f)".format(uzak[uzak.size / 2], uzakT[uzakT.size / 2]))
            if (ad.startsWith("8 dk")) assertTrue("gecikme işe yaramadı", uzak[uzak.size / 2] < uzakT[uzakT.size / 2] - 3)
            assertTrue("$ad: yanlış otobüs", b.count { it.no == 22 } >= b.size * 0.85)
        }
        val s = List(hatlar.length()) { dene(hatlar.getJSONObject(it), 1.0, 1.0, olu = true) }
        println("Servis hiç cevap vermezse: bekleme ortanca %.1f dk, kaçıran %d/%d".format(s.map { it.bekleme }.sorted()[s.size / 2], s.count { it.bekleme < 0 }, s.size))
        assertTrue(s.count { it.bekleme < -0.2 } <= s.size * 0.1)
        val a = List(hatlar.length()) { dene(hatlar.getJSONObject(it), 1.0, 1.0, kesik = true) }
        println("Yolda internet giderse: otobüsü sonradan tanıyan %d/%d, kaçıran %d".format(a.count { it.bindi && it.no == 22 }, a.size, a.count { it.bekleme < 0 }))
        println("   başka otobüsü kendisininki sanan ${a.count { it.no != 0 && it.no != 22 }}")
        assertTrue(a.count { it.bindi && it.no == 22 } >= a.size * 0.7 && a.count { it.no != 0 && it.no != 22 } <= a.size * 0.03)
        val y = List(hatlar.length()) { dene(hatlar.getJSONObject(it), 1.0, 1.0, sus = true, bos = true) }
        println("Sefer yapılmazsa: \"yolda görünmüyor\" haberi %d/%d, boşuna \"şimdi çık\" denen %d".format(y.count { it.yokHaberi }, y.size, y.count { it.cikti }))
        println("   boşuna çıkanlardan önceden uyarılan %d/%d".format(y.count { it.cikti && it.bosHaberi }, y.count { it.cikti }))
        assertTrue(y.count { it.yokHaberi || it.cikti } >= y.size * 0.9)
        assertTrue("ilk durak boşken uyarmıyor", y.count { it.cikti && it.bosHaberi } >= y.count { it.cikti } * 0.7)
        val v = List(hatlar.length()) { dene(hatlar.getJSONObject(it), 1.0, 1.0) }
        println("Otobüs ilk durakta beklerken: bekliyor denen %d, boşuna korkutulan %d".format(v.count { it.varHaberi }, v.count { it.bosHaberi }))
        assertTrue(v.none { it.bosHaberi })
    }

    /** Vapurda cümleler iskelenin diliyle kurulur: "durağına yürü", "varışın" gibi sözler çıkmaz */
    @Test fun vapurla() {
        val cik = 1_798_200_000_000L
        val simdi = "Vapur 17.50’de Karşıyaka iskelesinden kalkıyor."
        val c = Cikici(CikIstek(JSONObject().put("cik", cik).put("kalk", cik + 600_000).put("ad", "Vapur").put("durak", "Karşıyaka iskelesi").put("yuru", 8).put("once", "17.50 vapuru, Karşıyaka iskelesinden.").put("simdi", simdi).put("yuruyus", "Karşıyaka iskelesine yürü.").put("kala", "kalkıyor").put("geliyor", "kalkıyor")), model, cik - 1_800_000)
        val soz = LinkedHashSet<String>()
        val u = ArrayList<Uyari>()
        var t = cik - 1_800_000
        while (t < cik + 3_600_000) { val d = c.hesapla(t); d.uyari?.let { u.add(it) }; soz.add(d.baslik); soz.add(d.metin); if (d.bitti) break; t += 10_000 }
        println("Vapurla: ${u.map { "${it.baslik} | ${it.metin}" }}, ${soz.filter { "vapur" in it.lowercase() || "iskele" in it }.takeLast(5)}")
        assertTrue(u.size == 2 && u[1].baslik == "Şimdi çık" && u[1].metin == simdi)
        assertTrue(soz.none { "durağ" in it || "durakta" in it || "varışın" in it })
        assertTrue("Karşıyaka iskelesine yürü." in soz && "17.50 vapuru, Karşıyaka iskelesinden." in soz && "Vapur kalkıyor" in soz)
    }

    /** Trenle başlayan yolculukta yalnız saate bakılır */
    @Test fun trenle() {
        val cik = 1_798_200_000_000L
        val c = Cikici(CikIstek(JSONObject().put("cik", cik).put("kalk", cik + 600_000).put("ad", "İZBAN").put("durak", "Aliağa İZBAN").put("yuru", 8).put("var", "13.12").put("nereye", "Ev")), model, cik - 1_800_000)
        val u = ArrayList<Pair<String, Long>>()
        var t = cik - 1_800_000
        while (t < cik + 3_600_000) { val d = c.hesapla(t); d.uyari?.let { u.add(it.baslik to (t - cik) / 1000) }; if (d.bitti) break; t += 10_000 }
        println("Trenle çıkış uyarıları: $u, kapanış ${(t - cik) / 60_000} dk sonra")
        assertTrue(u.size == 2 && u[1].first == "Şimdi çık" && u[1].second in -40..10)
    }
}
