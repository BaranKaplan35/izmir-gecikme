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
}
