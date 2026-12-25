package com.raintigerstudio.yetisirmiyim

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

private val KOK = File(System.getenv("YM_KOK") ?: "../..")
internal fun dosya(ad: String) = File(KOK, ad)
internal val VERI by lazy { Veri(JSONObject(dosya("uygulama/veri.json").readText())) }

/** Telefonun arka plandaki hesabı, ekrandaki hesapla aynı mı? Beklenen değerleri test/denk-android.mjs yazar. */
class DenkTest {
    @Test fun ayni() {
        val j = JSONObject(dosya("android/app/build/denk.json").readText())
        val m = Model(j.getJSONObject("model"))
        val ma = Model(j.getJSONObject("modelAg"))
        val o = j.getJSONArray("o")
        var en = 0.0
        fun bak(a: Double, b: Double) { val f = Math.abs(a - b) / Math.max(1.0, Math.abs(b)); en = Math.max(en, f); assertTrue("$a yerine $b olmalı", f < 1e-6) }
        for (i in 0 until o.length()) {
            val s = o.getJSONObject(i)
            val k = s.getString("k")
            val (hat, yon) = k.split("-").map { it.toInt() }
            val yol = VERI.yol(hat, yon)
            bak(yol.uz, s.getDouble("uz"))
            val yer = s.getJSONArray("yer")
            for (n in 0 until yer.length()) { val q = yer.getJSONArray(n); val b = yol.yer(q.getDouble(0), q.getDouble(1), if (q.isNull(2)) null else q.getDouble(2)); if (q.isNull(3)) assertEquals(null, b) else bak(b!!, q.getDouble(3)) }
            val iz = s.getJSONArray("iz").let { a -> List(a.length()) { n -> a.getJSONArray(n).let { Nokta(it.getLong(0), it.getDouble(1)) } } }
            val t = s.getLong("t")
            for ((mm, ad) in listOf(m to "v", ma to "va")) {
                val v = mm.varis(k, t, s.getDouble("s0"), s.getDouble("s1"), mm.sonHiz(k, iz)); val b = s.getJSONArray(ad)
                bak(v.en, b.getDouble(0)); bak(v.orta, b.getDouble(1)); bak(v.gec, b.getDouble(2))
                bak(ihtimal(Varis(v.en / 60, v.orta / 60, v.gec / 60), s.getDouble("pay")), s.getJSONArray("p").getDouble(if (ad == "v") 0 else 1))
            }
            val z = zaman(t); bak(z.dk, s.getDouble("dk")); assertEquals(s.getInt("tarife"), z.tarife); assertEquals(s.getString("saat"), saatYaz(z.dk))
            val tr = s.getJSONArray("tren"); val b = VERI.trenler(s.getInt("ist"), s.getString("taraf"))
            assertEquals(tr.length(), b.size)
            for (n in b.indices) { bak(b[n].dk, tr.getJSONArray(n).getDouble(0)); assertEquals(tr.getJSONArray(n).getString(1), b[n].son) }
            val a = VERI.metroAralik(z.tarife, z.dk); if (s.isNull("metro")) assertEquals(null, a) else bak(a!!, s.getDouble("metro"))
            val kk = s.getJSONArray("kalkis"); val kb = VERI.kalkislar(hat, yon, z.tarife); assertEquals(kk.length(), kb.size)
        }
        println("Ekran ile arka plan aynı: ${o.length()} durum, en büyük fark $en")
    }

    /** Birden çok yerde görünen otobüsün gerçek yeri: 25 Aralık sabahının gerçek cevaplarında ekranla aynı seçim */
    @Test fun tekYer() {
        val o = org.json.JSONArray(dosya("android/app/build/tek.json").readText())
        val tek = HashMap<Int, TekYer>()
        var n = 0
        var cok = 0
        for (i in 0 until o.length()) {
            val q = o.getJSONObject(i)
            val g = yerler(q.getJSONArray("ham"))
            val b = q.getJSONArray("sonuc")
            assertEquals(b.length(), g.size)
            for (j in 0 until b.length()) {
                val s = b.getJSONObject(j)
                val k = g.getValue(s.getInt("no"))
                val y = s.getJSONArray("yolda")
                assertEquals(y.length(), k.size)
                val c = tek.getOrPut(q.getInt("hat")) { TekYer() }.sec(k, q.getLong("t")) { p -> y.getBoolean(k.indexOf(p)) }
                assertEquals("${q.getInt("hat")}/${s.getInt("no")}", s.getInt("sira"), if (c == null) -1 else k.indexOf(c))
                n++
                if (k.size > 1) cok++
            }
        }
        assertTrue(cok > 500)
        println("Gerçek yer seçimi aynı: $n otobüs, $cok tanesi birden çok yerde")
    }

    /** Dört ana hat dışında: ekranın gönderdiği yolla aynı yer ve süre çıkıyor mu */
    @Test fun butunHatlar() {
        val o = org.json.JSONArray(dosya("android/app/build/hatlar.json").readText())
        val m0 = Model(JSONObject(dosya("uygulama/model.json").readText()))
        var enYer = 0.0
        var enSure = 0.0
        for (i in 0 until o.length()) {
            val s = o.getJSONObject(i)
            val k = "${s.getInt("hat")}-${s.getInt("yon")}"
            val y = Yol.ekrandan(k, s.getJSONObject("yol").getJSONArray("guz"))
            assertEquals(s.getDouble("uz"), y.uz, 30.0)
            val yer = s.getJSONArray("yer")
            for (n in 0 until yer.length()) { val q = yer.getJSONArray(n); enYer = maxOf(enYer, Math.abs(y.yer(q.getDouble(0), q.getDouble(1), q.getDouble(2))!! - q.getDouble(3))) }
            val v = m0.ile(k, s.getJSONObject("yol")).varis(k, 1_798_200_000_000L, s.getDouble("s0"), s.getDouble("s1"), null)
            val b = s.getJSONArray("v"); enSure = maxOf(enSure, Math.abs(v.orta - b.getDouble(1)), Math.abs(v.en - b.getDouble(0)), Math.abs(v.gec - b.getDouble(2)))
        }
        println("Bütün hatlar: ${o.length()} hat, yer farkı en çok %.1f m, süre farkı en çok %.1f sn".format(enYer, enSure))
        assertTrue(enYer < 25 && enSure < 8)
    }
}
