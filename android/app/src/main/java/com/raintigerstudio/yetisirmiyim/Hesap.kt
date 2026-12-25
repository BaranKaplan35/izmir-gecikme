package com.raintigerstudio.yetisirmiyim

import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.ln
import kotlin.math.ln1p
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tanh

// Ekrandaki (uygulama/js/hesap.js) ve eğitimdeki (model/) hesabın aynısı. DenkTest aynı sonucu verdiklerini denetler.

private const val Q = PI / 180
private const val KY = Q * 6371000.0
private val KX = KY * cos(38.55 * Q)

/** Türkiye saati; gün 03.00'te döner. dk: gece yarısından beri dakika, tarife: 1 hafta içi, 2 cumartesi, 3 pazar */
class Zaman(val dk: Double, val tarife: Int)

private const val GUN = 86_400_000L
private fun yerel(t: Long) = t + 3 * 3_600_000L
private fun haftaGunu(t: Long) = Math.floorMod(Math.floorDiv(yerel(t), GUN) + 4, 7L).toInt()   // 0 pazar

fun zaman(t: Long): Zaman {
    var dk = Math.floorMod(yerel(t), GUN) / 1000 / 60.0
    var g = haftaGunu(t)
    if (dk < 180) { dk += 1440; g = (g + 6) % 7 }
    return Zaman(dk, if (g == 6) 2 else if (g == 0) 3 else 1)
}

fun saatYaz(dk: Double): String {
    val m = Math.floorMod(floor(dk).toInt(), 1440)
    return String.format(Locale.ROOT, "%02d.%02d", m / 60, m % 60)
}

internal fun sayi(o: Any?) = (o as? Number)?.toDouble() ?: o.toString().replace(',', '.').toDoubleOrNull() ?: 0.0

/** Servisin bir otobüs için verdiği yer */
class Yer(val no: Int, val yon: Int, val e: Double, val b: Double) { val yazi = "$yon,$e,$b" }

/** Servisin cevabı, otobüs numarasına göre; İzmir'in dışına düşen boş yerler atılır */
fun yerler(ham: JSONArray): Map<Int, List<Yer>> {
    val g = LinkedHashMap<Int, ArrayList<Yer>>()
    for (i in 0 until ham.length()) {
        val o = ham.getJSONObject(i)
        val y = Yer(o.getInt("OtobusId"), if (o.getInt("Yon") == 1) 1 else 2, sayi(o.opt("KoorX")), sayi(o.opt("KoorY")))
        if (y.e > 37.8 && y.e < 39.5 && y.b > 26 && y.b < 28.7) g.getOrPut(y.no) { ArrayList() }.add(y)
    }
    return g
}

/** Otobüslerin yattığı yerler; hesap.js içindeki GARAJ ile aynı */
private val GARAJ = listOf(38.3531 to 27.1447, 38.4848 to 27.0706, 38.3867 to 27.1886, 38.438 to 27.1677, 38.4047 to 27.0634, 38.4339 to 27.1717, 38.4607 to 27.2446, 38.1372 to 27.3779)
fun garajda(e: Double, b: Double) = GARAJ.any { hypot((it.second - b) * KX, (it.first - e) * KY) < 300 }

/**
 * Servis bir otobüs için aynı anda birden çok yer verebilir: biri otobüsün kendisi, öbürleri garajda ya da önceki görevde donup kalmış eski yerler.
 * Kıpırdayan yer gerçektir. İlk cevapta kıyaslayacak bir şey yoktur; yolun üstünde ve garaj dışında tek yer varsa o alınır. Ekrandaki TekYer (hesap.js) ile aynı kurallar.
 */
class TekYer {
    private class On(val t: Long, val yer: List<String>, val sec: String?)
    private val on = HashMap<Int, On>()

    /** Gerçek yer; bilinmiyorsa null */
    fun sec(k: List<Yer>, t: Long, yolda: (Yer) -> Boolean): Yer? {
        val o = on[k[0].no]
        var c: Yer? = null
        if (k.size == 1) c = k[0]
        else {
            if (o != null && t - o.t < 600_000) {
                val yeni = k.filter { it.yazi !in o.yer }
                if (yeni.size == 1) c = yeni[0] else if (yeni.isEmpty() && o.sec != null) c = k.firstOrNull { it.yazi == o.sec }
            }
            if (c == null) {
                val y = k.filter(yolda)
                val d = y.filter { !garajda(it.e, it.b) }
                c = if (d.size == 1) d[0] else if (d.isEmpty() && y.size == 1) y[0] else null
            }
        }
        on[k[0].no] = On(t, k.map { it.yazi }, c?.yazi)
        return c
    }
}

/** Bir hattın bir yönü: yolun çizgisi ve durakların yol üzerindeki yeri (metre) */
class Yol private constructor(val ad: String, private val x: DoubleArray, private val y: DoubleArray) {
    private val c = DoubleArray(x.size).also { for (i in 1 until x.size) it[i] = it[i - 1] + hypot(x[i] - x[i - 1], y[i] - y[i - 1]) }
    val uz = c[c.size - 1]

    companion object {
        /** veri.json'daki hâli: enlem ve boylam, yüz binde bir derece */
        fun veriden(ad: String, z: JSONObject): Yol {
            val g = z.getJSONArray("guz")
            val n = g.length() / 2
            return Yol(ad, DoubleArray(n) { (g.getInt(2 * it + 1) / 1e5 - 27.08) * KX }, DoubleArray(n) { (g.getInt(2 * it) / 1e5 - 38.6) * KY })
        }
        /** Ekranın gönderdiği hâl: metre. Bütün hatlar için çalışır. */
        fun ekrandan(ad: String, g: JSONArray) = (g.length() / 2).let { n -> Yol(ad, DoubleArray(n) { g.getDouble(2 * it) }, DoubleArray(n) { g.getDouble(2 * it + 1) }) }
    }

    /** Konumun ilk durağa kuş uçuşu uzaklığı, metre */
    fun ilkeUzak(enlem: Double, boylam: Double) = hypot((boylam - 27.08) * KX - x[0], (enlem - 38.6) * KY - y[0])

    /** Konumun yol üzerindeki yeri. Yol kendine yaklaşıyorsa (Menemen'deki halka gibi) önceki yere göre seçer. */
    fun yer(enlem: Double, boylam: Double, onceki: Double? = null, sinir: Double = 150.0): Double? {
        val px = (boylam - 27.08) * KX
        val py = (enlem - 38.6) * KY
        val o = ArrayList<DoubleArray>()
        for (i in 0 until x.size - 1) {
            val dx = x[i + 1] - x[i]
            val dy = y[i + 1] - y[i]
            val l = dx * dx + dy * dy
            if (l == 0.0) continue
            val u = max(0.0, min(1.0, ((px - x[i]) * dx + (py - y[i]) * dy) / l))
            val d = hypot(px - x[i] - u * dx, py - y[i] - u * dy)
            if (d < sinir) o.add(doubleArrayOf(d, c[i] + u * sqrt(l)))
        }
        if (o.isEmpty()) return null
        if (onceki != null) {
            val en = o.minOf { it[0] }
            val ileri = o.filter { it[0] < en + 40 && it[1] >= onceki - 150 && it[1] <= onceki + 6000 }
            if (ileri.isNotEmpty()) {
                val yakin = ileri.minOf { it[0] }
                return ileri.filter { it[0] < yakin + 25 }.minBy { abs(it[1] - onceki) }[1]
            }
        }
        return o.minBy { it[0] }[1]
    }
}

class Tren(val dk: Double, val son: String)

/** Duraklar, tarifeler ve yollar (veri.json) */
class Veri(j: JSONObject) {
    private val hat = j.getJSONObject("hat")
    private val izban = j.getJSONObject("izban")
    private val metro = j.getJSONObject("metro")

    fun yol(hatNo: Int, yon: Int) = Yol.veriden("$hatNo-$yon", hat.getJSONObject("$hatNo").getJSONObject("yon").getJSONObject("$yon"))

    fun kalkislar(hatNo: Int, yon: Int, tarife: Int): List<Double> {
        val k = hat.getJSONObject("$hatNo").getJSONObject("kalkis").optJSONObject("$tarife")?.optJSONArray("$yon") ?: return emptyList()
        return List(k.length()) { k.getDouble(it) }
    }

    /** Bir istasyondan bir yöne ('g' İzmir, 'k' Aliağa) kalkan bütün trenler */
    fun trenler(ist: Int, yon: String): List<Tren> {
        val i0 = izban.getJSONArray("ist")
        val n0 = i0.length()
        val sira = List(n0) { i0.getJSONArray(if (yon == "g") it else n0 - 1 - it) }
        val i = sira.indexOfFirst { it.getInt(0) == ist }
        val o = ArrayList<Tren>()
        val s = izban.getJSONArray(yon)
        for (k in 0 until s.length()) {
            val r = s.getJSONArray(k)
            val ilk = r.getInt(0)
            val n = (r.length() - 1) / 2
            val j = i - ilk
            if (j in 0 until n) o.add(Tren(r.getDouble(1 + 2 * j), sira[ilk + n].getString(1)))
        }
        return o.sortedBy { it.dk }
    }

    fun metroAralik(tarife: Int, dk: Double): Double? {
        val s = metro.getJSONArray("siklik")
        for (i in 0 until s.length()) { val r = s.getJSONArray(i); if (r.getInt(0) == tarife && dk >= r.getDouble(1) && dk < r.getDouble(2)) return r.getDouble(3) }
        return null
    }
}

/** Yüzde 10, 50 ve 90 */
class Varis(val en: Double, val orta: Double, val gec: Double)

/** Son 5 dakikada geçen saniye, gidilen metre ve o yolun tabloya göre süresi */
class Hiz(val saniye: Double, val metre: Double, val tablo: Double)

class Nokta(val t: Long, val s: Double)

/** Kayıtlardan öğrenilen model (model.json): yol tablosu, yanılma payları ve varsa küçük sinir ağı */
class Model private constructor(private val parca: Double, private val tablo: Map<String, DoubleArray>, private val yayilim: Array<DoubleArray>, private val ag: List<Array<DoubleArray>>?) {
    constructor(j: JSONObject) : this(
        j.getDouble("parca"),
        j.getJSONObject("tablo").let { t -> t.keys().asSequence().associateWith { sayilar(t.getJSONArray(it)) } },
        pay(j.getJSONArray("yayilim")),
        j.optJSONArray("ag")?.let { a -> List(a.length()) { i -> val w = a.getJSONArray(i); if (w.opt(0) is JSONArray) Array(w.length()) { sayilar(w.getJSONArray(it)) } else arrayOf(sayilar(w)) } }
    )

    /** Ekranın gönderdiği tablo kullanılır: hem bütün hatlar için var hem de o saatin trafiğine göre çarpılmış */
    fun ile(k: String, yol: JSONObject?): Model = if (yol == null || (ag != null && k in tablo)) this else Model(parca, mapOf(k to sayilar(yol.getJSONArray("tablo"))), pay(yol.getJSONArray("yay")), null)

    fun sure(k: String, s0: Double, s1: Double): Double {
        val p = tablo.getValue(k)
        var t = 0.0
        var s = s0
        while (s < s1) {
            val b = min(floor(s / parca).toInt(), p.size - 1)
            val z = if (b < p.size - 1) min(s1, (b + 1) * parca) else s1
            t += p[b] * (z - s)
            s = z
        }
        return t
    }

    /** O noktada bir metreyi kaç saniyede gider */
    fun metreSuresi(k: String, s: Double) = tablo.getValue(k).let { it[min(it.size - 1, floor(s / parca).toInt())] }

    fun sonHiz(k: String, iz: List<Nokta>): Hiz? {
        if (iz.size < 2) return null
        var j = iz.size - 1
        val z = iz[j]
        while (j > 0 && z.t - iz[j - 1].t <= 300_000) j--
        if (j == iz.size - 1) return null
        return Hiz((z.t - iz[j].t) / 1000.0, z.s - iz[j].s, sure(k, iz[j].s, z.s))
    }

    fun varis(k: String, t: Long, s0: Double, s1: Double, son: Hiz?): Varis {
        if (s1 <= s0) return Varis(0.0, 0.0, 0.0)
        val t0 = max(20.0, sure(k, s0, s1))
        val r = if (ag != null) agla(ag, ozellik(k, t, s0, s1, son, t0)) else yayilim[if (t0 < 300) 0 else if (t0 < 900) 1 else 2]
        return Varis(t0 * exp(r[0]), t0 * exp(r[1]), t0 * exp(r[2]))
    }

    private fun ozellik(k: String, t: Long, s0: Double, s1: Double, son: Hiz?, t0: Double): DoubleArray {
        val dk = (Math.floorMod(yerel(t), GUN) / 60_000).toInt()
        val saat = dk / 60 + (dk % 60) / 60.0
        var oran = 0.0
        var v = 0.0
        if (son != null && son.metre >= 300 && son.saniye >= 45) { oran = ln(max(0.33, min(3.0, son.saniye / max(1.0, son.tablo)))); v = 1.0 }
        val g = haftaGunu(t)
        return doubleArrayOf(ln(t0 / 60) / 2, (s1 - s0) / 20000, oran, v, sin(saat * PI / 12), cos(saat * PI / 12), sin(saat * PI / 6), cos(saat * PI / 6),
            if (g == 6) 1.0 else 0.0, if (g == 0) 1.0 else 0.0) + DoubleArray(YONLER.size) { if (YONLER[it] == k) 1.0 else 0.0 }
    }

    private fun agla(w: List<Array<DoubleArray>>, x: DoubleArray): DoubleArray {
        fun kat(v: DoubleArray, a: Array<DoubleArray>, b: DoubleArray) = DoubleArray(b.size) { j -> var t = b[j]; for (i in v.indices) t += v[i] * a[i][j]; t }
        fun sp(z: Double) = ln1p(exp(-abs(z))) + max(z, 0.0)
        val a = kat(x, w[0], w[1][0]).map { tanh(it) }.toDoubleArray()
        val b = kat(a, w[2], w[3][0]).map { tanh(it) }.toDoubleArray()
        val c = kat(b, w[4], w[5][0])
        return doubleArrayOf(c[1] - sp(c[0]), c[1], c[1] + sp(c[2]))
    }

    private companion object {
        val YONLER = listOf("602-1", "602-2", "748-1", "748-2", "749-1", "749-2", "800-1", "800-2")
        fun sayilar(a: JSONArray) = DoubleArray(a.length()) { a.getDouble(it) }
        fun pay(a: JSONArray) = Array(a.length()) { sayilar(a.getJSONArray(it)) }
    }
}

private fun fi(z: Double): Double {
    val t = 1 / (1 + 0.2316419 * abs(z))
    val d = 0.3989423 * exp(-z * z / 2)
    val p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
    return if (z > 0) 1 - p else p
}

/** Yetişme ihtimali. v dakika cinsinden varış, pay: trene kalan süre eksi yürüyüş */
fun ihtimal(v: Varis, pay: Double): Double {
    val fark = pay - v.orta
    return fi(fark / max(0.5, if (fark < 0) (v.orta - v.en) / 1.2816 else (v.gec - v.orta) / 1.2816))
}

enum class Hal { YESIL, SARI, KIRMIZI }
fun hal(p: Double) = if (p >= 0.88) Hal.YESIL else if (p >= 0.4) Hal.SARI else Hal.KIRMIZI
