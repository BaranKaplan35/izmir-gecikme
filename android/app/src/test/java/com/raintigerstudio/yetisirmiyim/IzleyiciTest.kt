package com.raintigerstudio.yetisirmiyim

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertTrue
import org.junit.Test
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone
import kotlin.math.abs

/** Botun kaydettiği gerçek seferleri takibe oynatır: uyarı, durağa varmadan kaç dakika önce geldi? */
class IzleyiciTest {
    private class K(val t: Long, val hat: Int, val oto: Int, val yon: Int, val e: String, val b: String)

    @Test fun kayittan() {
        val f = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.ROOT).apply { timeZone = TimeZone.getTimeZone("Europe/Istanbul") }
        val hepsi = dosya("veri").walk().filter { it.name.startsWith("konum-") }.flatMap { it.readLines().drop(1) }.map { it.split(",") }.filter { it[6] == "0" }
            .map { K(f.parse(it[0])!!.time, it[1].toInt(), it[2].toInt(), it[3].toInt(), it[4], it[5]) }.sortedBy { it.t }.toList()
        val model = Model(JSONObject(dosya("uygulama/model.json").readText()))
        val pay = ArrayList<Double>()
        val kapanis = ArrayList<Double>()
        var kacan = 0
        var sefer = 0
        for ((_, l) in hepsi.groupBy { Triple(it.hat, it.oto, it.yon) }) {
            val yon = if (l[0].yon == 1) 1 else 2
            val yol = VERI.yol(l[0].hat, yon)
            // Sefere böl: yer geri gidince ya da uzun ara verince yeni sefer
            var par = ArrayList<Pair<K, Double>>()
            val parcalar = ArrayList<List<Pair<K, Double>>>()
            var on: Double? = null
            for (k in l) {
                val s = yol.yer(k.e.toDouble(), k.b.toDouble(), on) ?: continue
                if (par.isNotEmpty() && (s < par.last().second - 400 || k.t - par.last().first.t > 600_000)) { parcalar.add(par); par = ArrayList() }
                par.add(k to s); on = s
            }
            parcalar.add(par)
            val duraklar = JSONObject(dosya("uygulama/veri.json").readText()).getJSONObject("hat").getJSONObject("${l[0].hat}").getJSONObject("yon").getJSONObject("$yon").getJSONArray("durak").let { d -> List(d.length()) { d.getJSONArray(it).getDouble(2) } }
            for (p in parcalar) for (hedef in duraklar.filterIndexed { i, s -> i % 4 == 2 && p.size >= 8 && s > p[0].second + 3500 && s < p.last().second - 60 }) {
                val bas = p.firstOrNull { it.second > 300 } ?: continue
                val i1 = p.indexOfFirst { it.second >= hedef }
                val (a, b) = p[i1 - 1] to p[i1]
                val gercek = a.first.t + ((hedef - a.second) / (b.second - a.second) * (b.first.t - a.first.t)).toLong()
                sefer++
                val ist = Istek(JSONObject().put("hat", l[0].hat).put("yon", yon).put("oto", l[0].oto).put("s", hedef).put("durak", "Durak").put("tur", "izban").put("ist", 4).put("taraf", "k").put("yuru", 3).put("tren", JSONObject.NULL))
                val iz = Izleyici(VERI, model, ist, bas.first.t)
                var uyari: Long? = null
                var bitti = false
                var t = bas.first.t
                var n = 0
                var okuma = 0L
                while (t < gercek + 1_800_000 && !bitti) {
                    if (t - okuma >= 20_000) { okuma = t; while (n + 1 < p.size && p[n + 1].first.t <= t) n++; val k = p[n].first; iz.belediye(JSONArray().put(JSONObject().put("OtobusId", k.oto).put("Yon", k.yon).put("KoorX", k.e.replace('.', ',')).put("KoorY", k.b.replace('.', ','))), t) }
                    val d = iz.hesapla(t)
                    if (d.uyari != null && d.uyari!!.baslik.startsWith("İnmeye") && uyari == null) uyari = t
                    bitti = d.bitti
                    t += 10_000
                }
                if (uyari == null || uyari > gercek) kacan++ else pay.add((gercek - uyari) / 60_000.0)
                assertTrue("takip kapanmadı", bitti)
                kapanis.add((t - gercek) / 60_000.0)
            }
        }
        kapanis.sort()
        println("Takip, otobüs durağa vardıktan sonra kapandı (dk): ortanca %.1f, onda dokuzu %.1f, en çok %.1f, vardığından önce kapanan %d".format(kapanis[kapanis.size / 2], kapanis[kapanis.size * 9 / 10], kapanis.last(), kapanis.count { it < 0 }))
        pay.sort()
        println("Kayıttan %d durak. Uyarı durağa varmadan önce geldi: %d, geç kaldı: %d. Öncelik (dk): en az %.1f, onda biri %.1f, ortanca %.1f, onda dokuzu %.1f, en çok %.1f".format(sefer, pay.size, kacan, pay.first(), pay[pay.size / 10], pay[pay.size / 2], pay[pay.size * 9 / 10], pay.last()))
        assertTrue(sefer > 10)
        assertTrue("uyarı çok sık geç kalıyor", kacan <= sefer * 0.02)
    }

    /** Telefonun yeri otobüsle birlikte ilerleyince GPS'e geçilir ve durağın hemen önünde ikinci uyarı gelir */
    @Test fun gps() {
        val yol = VERI.yol(748, 1)
        val z = JSONObject(dosya("uygulama/veri.json").readText()).getJSONObject("hat").getJSONObject("748").getJSONObject("yon").getJSONObject("1").getJSONArray("durak")
        val durak = List(z.length()) { z.getJSONArray(it) }
        val hedef = durak[30].getDouble(2)
        val model = Model(JSONObject(dosya("uygulama/model.json").readText()))
        val t0 = 1_798_140_000_000L
        val iz = Izleyici(VERI, model, Istek(JSONObject().put("hat", 748).put("yon", 1).put("oto", 5).put("s", hedef).put("durak", "Durak").put("tur", "izban").put("ist", 4).put("taraf", "k").put("yuru", 3).put("tren", JSONObject.NULL)), t0)
        // Otobüs saatte 36 km gider; belediye 60 saniye geç gösterir
        fun nokta(s: Double): Pair<Double, Double> { val i = durak.indexOfLast { it.getDouble(2) <= s }.coerceIn(0, durak.size - 2); val (a, b) = durak[i] to durak[i + 1]; val u = ((s - a.getDouble(2)) / (b.getDouble(2) - a.getDouble(2))).coerceIn(0.0, 1.0); return (a.getDouble(3) + (b.getDouble(3) - a.getDouble(3)) * u) / 1e5 to (a.getDouble(4) + (b.getDouble(4) - a.getDouble(4)) * u) / 1e5 }
        val bas = durak[18].getDouble(2)
        val u = ArrayList<String>()
        var t = t0
        var bitti = false
        while (!bitti && t < t0 + 3_600_000) {
            val s = bas + (t - t0) / 1000.0 * 10
            if ((t - t0) % 20_000 == 0L) { val (e, b) = nokta(maxOf(bas, s - 600)); iz.belediye(JSONArray().put(JSONObject().put("OtobusId", 5).put("Yon", 1).put("KoorX", e).put("KoorY", b)), t) }
            val (e, b) = nokta(s); iz.telefon(e, b, 12.0, t)
            if ((t - t0) % 10_000 == 0L) { val d = iz.hesapla(t); d.uyari?.let { u.add("${it.baslik} (${((hedef - s)).toInt()} m kala)") }; bitti = d.bitti }
            t += 5_000
        }
        println("GPS denemesi: içinde=${iz.icinde}, uyarılar: $u")
        assertTrue(iz.icinde)
        assertTrue(u.any { it.startsWith("İnmeye hazırlan") } && u.any { it.startsWith("Burada in") })
        assertTrue(abs(yol.uz) > 0)
    }
}
