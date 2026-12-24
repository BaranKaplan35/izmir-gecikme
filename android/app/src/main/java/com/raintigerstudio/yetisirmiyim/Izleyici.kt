package com.raintigerstudio.yetisirmiyim

import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Takip edilecek yolculuk; ekrandaki seçimden gelir */
class Istek(j: JSONObject) {
    val hat = j.getInt("hat")
    val yon = j.getInt("yon")
    val oto = j.getInt("oto")
    val hedef = j.getDouble("s")            // inilecek durağın yol üzerindeki yeri, metre
    val durak: String = j.getString("durak")
    val metro = j.getString("tur") == "metro"
    /** Trene geçilmeyecek, yalnızca bir durakta inilecek */
    val duz = j.getString("tur") == "durak"
    /** Dört ana hat dışındakilerin yolu ve süresi ekrandan gelir */
    val yol: JSONObject? = j.optJSONObject("yol")
    val ist = j.getInt("ist")
    val taraf: String = j.optString("taraf", "k")
    val yuru = j.getDouble("yuru")
    val tren = if (j.isNull("tren")) null else j.getDouble("tren")
}

class Uyari(val baslik: String, val metin: String)

/** Bir andaki durum: bildirimde ne yazacağı ve varsa çalınacak uyarı */
class Durum(val hal: Hal?, val baslik: String, val metin: String, val oran: Double, val trenAni: Long?, val kalanDk: Double?, val uyari: Uyari?, val bitti: Boolean)

/**
 * Otobüsü durağa kadar izler. Telefona bağlı hiçbir şey içermez; IzleyiciTest gerçek kayıtları buraya oynatıp
 * uyarının kaç dakika önce geldiğini ölçer.
 */
class Izleyici(private val veri: Veri, model0: Model, val istek: Istek, private val basla: Long) {
    private val ad = "${istek.hat}-${istek.yon}"
    private val model = model0.ile(ad, istek.yol)
    private val yol = istek.yol?.let { Yol.ekrandan(ad, it.getJSONArray("guz")) } ?: veri.yol(istek.hat, istek.yon)
    private val trenler = if (istek.metro || istek.duz) emptyList() else veri.trenler(istek.ist, istek.taraf)

    private var oto: Nokta? = null                       // belediyenin verdiği yer; an, yerin son değiştiği an
    private val izOto = ArrayList<Nokta>()
    private var gps: Nokta? = null
    private val izGps = ArrayList<Nokta>()
    private var uyan = 0                                 // GPS ile otobüsün art arda kaç kez uyuştuğu
    private var ilkUyan = 0.0
    /** Telefon gerçekten bu otobüsün içinde: yeri birkaç kez uyuştu ve birlikte yol aldılar */
    var icinde = false; private set
    private var sonVeri = basla

    private var hedefTren: Tren? = null
    private var kacti = 0
    private var hazirlandi = 0L
    private var inDendi = false
    private var koptuDendi = false
    private var dondu = false                            // otobüs karşı yönde görünüyor: son durağa varmış

    /** Belediye servisinin cevabı */
    fun belediye(ham: JSONArray, t: Long) {
        var en: Double? = null
        var karsi = false
        for (i in 0 until ham.length()) {
            val o = ham.getJSONObject(i)
            if (o.getInt("OtobusId") != istek.oto) continue
            if ((if (o.getInt("Yon") == 1) 1 else 2) != istek.yon) { karsi = true; continue }
            val s = yol.yer(sayi(o.get("KoorX")), sayi(o.get("KoorY")), oto?.s) ?: continue
            if (en == null || abs(s - (oto?.s ?: s)) < abs(en - (oto?.s ?: s))) en = s
        }
        dondu = en == null && karsi && oto.let { it != null && it.s > istek.hedef * 0.6 }
        if (en == null) return
        val o = oto
        if (o != null && en < o.s - 400) return          // geri gitmez; yanlış okunan yer
        sonVeri = t
        if (o == null || en > o.s + 12) { oto = Nokta(t, en); ekle(izOto, oto!!) }
    }

    /** Telefonun kendi yeri. Yola uzaksa ya da otobüsle uyuşmuyorsa kullanılmaz. */
    fun telefon(enlem: Double, boylam: Double, dogruluk: Double, t: Long) {
        if (dogruluk > 60) return
        val s = yol.yer(enlem, boylam, gps?.s ?: oto?.s, 70.0) ?: return
        val g = gps
        if (g != null && s < g.s - 200) return
        if (g == null || s > g.s + 12) { gps = Nokta(t, s); ekle(izGps, gps!!) } else gps = Nokta(max(g.t, t - 15_000), g.s)
        val o = tahmin(oto ?: return, t)
        // Belediyenin verdiği yer bir dakikaya kadar eskidir; o arada otobüs bir kilometre gidebilir
        if (abs(o - s) < 900) { if (uyan++ == 0) ilkUyan = s; if (uyan >= 3 && s - ilkUyan > 250) icinde = true } else if (!icinde) uyan = 0
    }

    private fun ekle(iz: ArrayList<Nokta>, n: Nokta) { iz.add(n); while (iz.size > 2 && n.t - iz[0].t > 420_000) iz.removeAt(0) }

    /** Son bilinen yerden bu yana tablodaki hızla yürüdüğünü varsayar, en çok 80 saniye */
    private fun tahmin(n: Nokta, t: Long) = if (n.s < 150) n.s else min(yol.uz, n.s + min(80.0, (t - n.t) / 1000.0) / model.metreSuresi(yol.ad, n.s))

    fun hesapla(t: Long): Durum {
        val z = zaman(t)
        val g = gps
        val kendi = icinde && g != null && t - g.t < 60_000
        val n = if (kendi) g!! else oto
        if (n == null) return Durum(null, "${istek.hat} izleniyor", "Otobüsün yeri bekleniyor.", 0.0, null, null, kopukMu(t), t - sonVeri > 1_200_000)
        if (kendi) sonVeri = t

        // Varışa kalan süre, dakika
        val v: Varis
        // Belediyenin verisi bazen dakikalarca susuyor ama otobüs gidiyor. İnme uyarısı bu süreyi de sayar; erken çalması geç kalmasından iyidir.
        var yakin = false
        var tahmini = 0.0
        var asti = false                                 // hesaba göre durağı dört dakikadan çok önce geçmiş olmalı
        if (n.s < 150) {
            val k = (istek.yol?.getJSONArray("kalkis")?.let { a -> List(a.length()) { a.getDouble(it) } } ?: veri.kalkislar(istek.hat, istek.yon, z.tarife)).firstOrNull { it >= z.dk - 2 } ?: z.dk
            val m = model.varis(yol.ad, t, 0.0, istek.hedef, null)
            v = Varis(k - z.dk + m.en / 60, k - z.dk + m.orta / 60, k - z.dk + 2 + m.gec / 60)
        } else {
            val m = model.varis(yol.ad, n.t, n.s, istek.hedef, model.sonHiz(yol.ad, if (kendi) izGps else izOto))
            val gecen = min(90.0, (t - n.t) / 1000.0)
            v = Varis(max(0.0, m.en - gecen) / 60, max(0.0, m.orta - gecen) / 60, max(0.4, max(0.0, m.gec - gecen) / 60))
            val sessiz = min(360.0, (t - n.t) / 1000.0)
            yakin = m.orta - sessiz <= ORTA_KALA || m.en - sessiz <= EN_KALA
            tahmini = max(0.0, m.orta - sessiz) / 60
            asti = (t - n.t) / 1000.0 - m.orta > 240
        }
        val sim = tahmin(n, t)
        val kalan = istek.hedef - sim
        val dk = v.orta.roundToInt()

        // Tren
        var uyari: Uyari? = null
        val p = { x: Tren -> ihtimal(v, x.dk - z.dk - istek.yuru) }
        val gelecek = trenler.filter { it.dk >= z.dk - 0.2 }
        val eski = hedefTren
        if (eski == null) hedefTren = gelecek.firstOrNull { it.dk == istek.tren } ?: gelecek.firstOrNull { p(it) >= 0.4 } ?: gelecek.lastOrNull()
        else {
            // Kısa süreli oynamalar haber edilmesin: kaçtığı üç kez üst üste görülmeli
            kacti = if (p(eski) < 0.2) kacti + 1 else 0
            val erken = gelecek.firstOrNull { it.dk < eski.dk && p(it) >= 0.85 }
            if (kacti >= 3) {
                hedefTren = gelecek.firstOrNull { it.dk > eski.dk && p(it) >= 0.4 }; kacti = 0
                uyari = hedefTren?.let { Uyari("${saatYaz(eski.dk)} treni kaçıyor", "Sonraki ${saatYaz(it.dk)}. Peronda ${dakika(it.dk - z.dk - v.orta - istek.yuru)} beklersin.") }
                    ?: Uyari("${saatYaz(eski.dk)} treni kaçıyor", "Bu yöne başka tren yok.")
            } else if (erken != null) {
                hedefTren = erken; kacti = 0
                uyari = Uyari("${saatYaz(erken.dk)} trenine yetişebilirsin", "Otobüs beklenenden hızlı gidiyor.")
            }
        }
        val h = hedefTren
        val pay = h?.let { it.dk - z.dk - v.orta - istek.yuru } ?: 0.0
        val aralik = if (istek.metro) veri.metroAralik(z.tarife, z.dk + v.orta + istek.yuru) else null
        val hal = if (istek.duz) Hal.YESIL else if (istek.metro) (if (aralik != null) Hal.YESIL else Hal.KIRMIZI) else if (h == null) Hal.KIRMIZI else hal(p(h))
        val trenYazi = when {
            istek.duz -> ""
            istek.metro -> if (aralik != null) "Metro ${sayiYaz(aralik)} dakikada bir geliyor." else "Metro o saatte çalışmıyor."
            h == null -> "Bu yöne başka tren yok."
            hal == Hal.YESIL -> "${saatYaz(h.dk)} ${h.son} trenine ${dakika(pay)} payın var."
            hal == Hal.SARI -> "${saatYaz(h.dk)} ${h.son} treni ucu ucuna."
            else -> "${saatYaz(h.dk)} ${h.son} trenini ${dakika(-pay)} ile kaçırırsın."
        }

        // İnme uyarısı: yaklaşık üç dakika kala, bir de telefon otobüsün içindeyse durağın hemen önünde
        val inis = if (kendi && kalan <= 130 && !inDendi) "Burada in: ${istek.durak}" else if (hazirlandi == 0L && n.s >= 150 && (yakin || kalan <= 500 || dondu)) "İnmeye hazırlan: ${istek.durak}" else null
        if (inis != null) {
            if (kendi && kalan <= 130) inDendi = true
            if (hazirlandi == 0L) hazirlandi = t
            uyari = Uyari(inis, if (istek.duz) "Eşyanı topla, otobüs durağa yaklaşıyor." else trenYazi + if (hal == Hal.SARI) " İnince hızlan." else "")
        }
        uyari = uyari ?: kopukMu(t)

        val gecti = n.s > istek.hedef + 60 || (hazirlandi > 0 && (asti || dondu || t - hazirlandi > 900_000)) || t - sonVeri > 1_200_000 || t - basla > 3 * 3_600_000L
        val baslik = when { istek.duz -> if (dk <= 0) "Durağa geldin" else "${sureYaz(dk)} sonra ineceksin"; istek.metro -> if (aralik != null) "Metro bekletmez" else "Metro yok"; h == null -> "Tren kalmadı"; hal == Hal.YESIL -> "Yetişirsin"; hal == Hal.SARI -> "Ucu ucuna"; else -> "Yetişemezsin" }
        val yer = if (dk <= 0) "${istek.durak} durağındasın." else "${istek.durak} ${sureYaz(dk)} sonra."
        val sustu = ((t - sonVeri) / 60_000.0).roundToInt()
        val metin = if (!kendi && t - sonVeri > 120_000) "Otobüsün yeri $sustu dakikadır gelmiyor. ${istek.durak} " + (if (tahmini < 0.5) "yakın olmalı." else "tahminen ${sureYaz(max(1, tahmini.roundToInt()))} sonra.") else "$yer $trenYazi".trim()
        return Durum(hal, baslik, metin, (sim / istek.hedef).coerceIn(0.0, 1.0), h?.let { t + ((it.dk - z.dk) * 60_000).toLong() }, v.orta, uyari, gecti)
    }

    /** Uyarı verilemeyecekse kullanıcı bunu bilmeli: sekiz dakika haber yoksa bir kez söyle */
    private fun kopukMu(t: Long): Uyari? {
        if (t - sonVeri < 480_000 || koptuDendi) return null
        koptuDendi = true
        return Uyari("Otobüsün yeri gelmiyor", "Durağını kendin izle. Yer gelirse takibe devam ederim.")
    }

    private companion object {
        // Kayıtlardaki 381 durakta denendi: uyarı ortanca 2,9 dakika önce geliyor, yirmi durakta bir 1,6 dakikadan kısa. test/uyari.mjs
        const val ORTA_KALA = 180.0
        const val EN_KALA = 120.0
    }

    private fun sayi(o: Any) = (o as? Number)?.toDouble() ?: o.toString().replace(',', '.').toDoubleOrNull() ?: 0.0
    private fun sayiYaz(d: Double) = if (d % 1 == 0.0) "${d.toInt()}" else "$d".replace('.', ',')
    private fun dakika(d: Double) = "${max(1, d.roundToInt())} dk"
    private fun sureYaz(m: Int) = if (m >= 60) "${m / 60} sa ${m % 60} dk" else "$m dk"
}
