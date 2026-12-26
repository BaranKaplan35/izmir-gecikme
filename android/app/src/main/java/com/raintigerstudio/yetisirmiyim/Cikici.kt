package com.raintigerstudio.yetisirmiyim

import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** "Çıkma vaktini haber ver": ekrandaki yolculuğun ilk bacağı. Saatler milisaniye. */
class CikIstek(j: JSONObject) {
    val cik = j.getLong("cik")                           // plana göre evden çıkış
    val kalk = j.getLong("kalk")                         // aracın durakta olacağı an
    val ad: String = j.getString("ad")                   // 868, İZBAN, Metro
    val durak: String = j.getString("durak")
    val yuru = j.getDouble("yuru")                       // durağa yürüyüş, payıyla, dakika
    val varis: String = j.optString("var")
    val nereye: String = j.optString("nereye")
    val hat = j.optInt("hat", 0)                         // 0: otobüs değil, yalnız saate bakılır
    val yon = j.optInt("yon", 1)
    val s = j.optDouble("s", 0.0)                        // bineceği durağın yol üzerindeki yeri
    val kalkis = j.optLong("kalkis", 0)                  // seferin ilk duraktan kalkışı
    val yol: JSONObject? = j.optJSONObject("yol")
    val sonraki: String = j.optString("sonraki")         // aynı durağa gelen sonraki sefer, 13.18
    // İskele, istasyon ve durak aynı cümleyle anlatılmaz: sözler ekrandan gelir, gelmeyen boş kalır (yolculuk.js haberSoz)
    val once: String = j.optString("once")               // çıkmadan önce: "17.50 vapuru, Karşıyaka iskelesinden."
    val simdi: String = j.optString("simdi")             // otobüs dışında "Şimdi çık" cümlesi: "Vapur 17.50'de Karşıyaka iskelesinden kalkıyor."
    val yuruyus: String = j.optString("yuruyus")         // çıkınca: "Karşıyaka iskelesine yürü."
    val kala: String = j.optString("kala", "durakta")    // "Vapur 12 dk sonra kalkıyor"
    val geliyor: String = j.optString("geliyor", "durağa geliyor")
}

class CikDurum(val baslik: String, val metin: String, val cikAni: Long, val oran: Double, val uyari: Uyari?, val hafif: Boolean, val bitti: Boolean, val bindi: Boolean)

/**
 * Bineceği otobüsü evden itibaren izler: otobüs gecikirse çıkışı geciktirir, erken gelirse öne çeker, vakti gelince haber verir.
 * Telefona bağlı hiçbir şey içermez; CikiciTest gecikmiş ve erken gelen otobüslerle sınar.
 */
class Cikici(private val istek: CikIstek, model0: Model, private val basla: Long) {
    private val k = "${istek.hat}-${istek.yon}"
    private val model = model0.ile(k, istek.yol)
    private val yol = istek.yol?.let { Yol.ekrandan(k, it.getJSONArray("guz")) }
    private var oto: Nokta? = null
    private val iz = ArrayList<Nokta>()
    /** Bineceği otobüsün numarası; bulununca iniş takibi bununla sürer */
    var no = 0; private set
    private var sonGorus = 0L
    private var sonOkuma = 0L
    private var bekleyen = -1                            // son cevapta ilk durakta duran otobüs; -1 bilinmiyor
    private var hazirDendi = false
    private var yokDendi = false
    private var soylenen = 0L                            // en son haber verilen çıkış anı
    var ciktiDendi = 0L; private set

    private val tek = TekYer()

    fun belediye(ham: JSONArray, t: Long) {
        val y = yol ?: return
        sonOkuma = t
        var en: Triple<Int, Double, Double>? = null      // otobüs, yer, tarifedeki seferden sapma
        val g = yerler(ham)
        bekleyen = if (g.isEmpty()) -1 else 0
        for ((id, hepsi) in g) {
            val o = tek.sec(hepsi, t) { q -> q.yon != istek.yon || y.yer(q.e, q.b) != null }
            // Gerçek yeri bilinmeyen otobüs, garaj dışındaki yerlerinden biri ilk duraktaysa bekliyor sayılır
            if (if (o != null) y.ilkeUzak(o.e, o.b) < 250 else hepsi.any { !garajda(it.e, it.b) && y.ilkeUzak(it.e, it.b) < 250 }) bekleyen++
            if (o == null || o.yon != istek.yon || (no != 0 && id != no)) continue
            val s = y.yer(o.e, o.b, if (id == no) oto?.s else null) ?: continue
            if (s < 150) continue
            // Bu otobüs ilk duraktan ne zaman çıkmış olmalı? Bineceğimiz seferin kalkışına en yakın olan bizimkidir.
            val sapma = abs(t - model.sure(k, 0.0, s) * 1000 - istek.kalkis) / 60_000
            // Duraktan geçmiş bir otobüs ancak kişi yola çıktıysa ve sefer çok iyi tutuyorsa bizimkidir: arada veri kesilmiş, otobüs o sırada geçmiştir.
            // Son durakta bekleyen önceki otobüs de zamanla aynı sefere benzer; yolun sonu bu yüzden sayılmaz.
            if (no == 0 && (sapma > 14 || (s > istek.s + 60 && (sapma > 5 || s > y.uz - 400 || ciktiDendi == 0L || t < ciktiDendi + (istek.yuru * 45_000).toLong())))) continue
            if (en == null || sapma < en.third) en = Triple(id, s, sapma)
        }
        if (en == null) { if (no != 0 && t - sonGorus > 420_000 && ciktiDendi == 0L) { no = 0; oto = null; iz.clear() }; return }
        no = en.first; sonGorus = t
        val o = oto
        if (o != null && en.second < o.s - 400) return
        if (o == null || en.second > o.s + 12) { oto = Nokta(t, en.second); iz.add(oto!!); while (iz.size > 2 && t - iz[0].t > 420_000) iz.removeAt(0) }
    }

    fun hesapla(t: Long): CikDurum {
        val n = oto
        var cik = istek.cik
        var durakta = istek.kalk
        var nerede = ""
        if (n != null && n.s < istek.s + 60) {
            val v = model.varis(k, n.t, n.s, istek.s, model.sonHiz(k, iz))
            val gecen = min(480.0, (t - n.t) / 1000.0)        // servis bazı saatlerde yedi dakika susuyor
            durakta = t + (max(0.0, v.orta - gecen) * 1000).toLong()
            cik = t + (max(0.0, v.en - gecen) * 1000).toLong() - ((istek.yuru + 1) * 60_000).toLong()
            val kay = ((durakta - istek.kalk) / 60_000.0).roundToInt()
            nerede = if (kay >= 2) "${istek.ad} $kay dakika geç geliyor. " else if (kay <= -2) "${istek.ad} ${-kay} dakika erken geliyor. " else "${istek.ad} vaktinde geliyor. "
        }
        // Kalkışa az kala ilk durağa bakılır: kayıtlarımızda orada otobüs yoksa sefer çoğu kez görünmedi (model/genel.py ilk_durak)
        val taze = t - sonOkuma < 150_000
        if (n == null && istek.hat != 0 && taze && istek.kalkis - t in -150_000L..480_000L) nerede = when {
            bekleyen > 0 -> "${istek.ad} ilk durakta bekliyor. "
            bekleyen == 0 -> "İlk durakta ${istek.ad} görünmüyor, sefer gecikebilir ya da gelmeyebilir. " + (if (istek.sonraki.isEmpty()) "" else "Sonraki ${istek.sonraki}. ")
            else -> ""
        }
        // Kalkış saati geçti, servis çalışıyor ama otobüs yolda yok: şu anda kalksa bile durağa bu kadar sürede gelir, o zamana kadar evde beklenir
        val kalkmadi = n == null && istek.hat != 0 && t > istek.kalkis + 150_000 && taze
        if (kalkmadi) {
            val v = model.varis(k, t, 0.0, istek.s, null)
            val erken = t + (v.en * 1000).toLong() - ((istek.yuru + 1) * 60_000).toLong()
            if (erken > cik) { cik = erken; durakta = t + (v.orta * 1000).toLong() }
            nerede = if (bekleyen == 0) "${istek.ad} ne yolda ne ilk durakta görünüyor. " else "${istek.ad} daha yola çıkmadı. "
        }
        val gecti = n != null && n.s >= istek.s + 60
        val kala = (cik - t) / 60_000.0
        val dDk = ((durakta - t) / 60_000.0).roundToInt()

        var uyari: Uyari? = null
        var hafif = false
        if (ciktiDendi == 0L && !gecti) {
            if (kala <= 0.5) {
                ciktiDendi = t
                uyari = Uyari("Şimdi çık", if (istek.hat == 0 && istek.simdi.isNotEmpty()) istek.simdi else "$nerede${istek.durak} durağında ${saat(durakta)} gibi.".replace("  ", " "))
            } else if (kalkmadi && !yokDendi && t > istek.kalkis + 330_000 && istek.cik - t < 630_000) {
                yokDendi = true
                uyari = Uyari("${istek.ad} yolda görünmüyor", "${saat(istek.kalkis)} kalkışı geçti ama otobüs görünmüyor. " + (if (istek.sonraki.isEmpty()) "" else "Sonraki ${istek.sonraki}. ") + "Yola çıkarsa haber veririm.")
            } else if (!hazirDendi && kala <= 10.5) {
                hazirDendi = true; soylenen = cik; hafif = true
                uyari = Uyari("${kala.roundToInt()} dakika sonra çık", "$nerede${saat(cik)} çıkışına hazırlan.")
            } else if (hazirDendi && cik - soylenen >= 240_000) {
                soylenen = cik; hafif = true
                uyari = Uyari("Biraz daha otur", "$nerede Çıkış ${saat(cik)} oldu.".replace("  ", " "))
            } else if (hazirDendi && soylenen - cik >= 180_000) {
                soylenen = cik; hafif = true
                uyari = Uyari("${max(1, kala.roundToInt())} dakika sonra çık", "$nerede Çıkış ${saat(cik)} oldu.".replace("  ", " "))
            }
        }
        val baslik = if (ciktiDendi > 0) (if (dDk <= 0) "${istek.ad} ${istek.geliyor}" else "${istek.ad} $dDk dk sonra ${istek.kala}") else if (kala < 1) "Şimdi çık" else "${saat(cik)} çıkış, ${sure(kala)} kaldı"
        val metin = if (ciktiDendi > 0) "${istek.yuruyus.ifEmpty { "${istek.durak} durağına yürü." }} $nerede".trim() else nerede + istek.once.ifEmpty { "${istek.nereye} varışın ${istek.varis}." }
        val bitti = gecti || (if (kalkmadi) t > istek.kalkis + 45 * 60_000 else t > max(durakta, istek.kalk) + 12 * 60_000) || t - basla > 3 * 3_600_000L
        val top = max(1.0, (istek.cik - basla) / 60_000.0)
        return CikDurum(baslik, metin, cik, (1 - kala / top).coerceIn(0.0, 1.0), uyari, hafif, bitti, gecti)
    }

    private fun saat(t: Long) = saatYaz(zaman(t).dk)
    private fun sure(d: Double): String { val m = d.roundToInt(); return if (m >= 60) "${m / 60} sa ${m % 60} dk" else "$m dk" }
}
