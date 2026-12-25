package com.raintigerstudio.yetisirmiyim

import android.Manifest.permission
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.AudioAttributes
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.roundToInt

/**
 * İki iş yapar. "Çıkma vaktini haber ver": bineceğin otobüsü evden izler, vakti gelince titrer; otobüse binince ikinciye geçer.
 * "İnerken haber ver": ekran kapalıyken otobüsü izler, durağa yaklaşınca titrer, tren kaçacaksa haber verir.
 * Yer iki yerden gelir: belediyenin servisi ve izin varsa telefonun GPS'i. Konum telefondan çıkmaz.
 */
class Takip : Service(), LocationListener {
    private lateinit var izleyici: Izleyici
    private var istek: Istek? = null
    private var cik: CikIstek? = null
    private var cikici: Cikici? = null
    private var devam: JSONObject? = null                // otobüse binince izlenecek iniş
    private var cikten = false                           // bu izleme çıkma uyarısından mı doğdu
    private lateinit var veri: Veri
    private lateinit var model: Model
    private var arka = false                             // alarmla açıldı: telefonun konumuna izin yok
    private lateinit var isci: Handler
    private var ip: HandlerThread? = null
    private var uyanik: PowerManager.WakeLock? = null
    private var sonOkuma = 0L
    private var bitti = false

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, bayrak: Int, no: Int): Int {
        val j = i?.getStringExtra(ISTEK)
        arka = i?.getBooleanExtra(ARKA, false) ?: false
        if (i?.action == BITIR || j == null) { on(); kapat(); return START_NOT_STICKY }
        temizle()
        val o = JSONObject(j)
        cikten = o.optString("mod") == "cik"
        if (cikten) { cik = CikIstek(o); istek = null; devam = o.optJSONObject("devam") } else { istek = Istek(o); cik = null; devam = null }
        cikici = null
        kanallar()
        on()
        durumYaz(o)
        bitti = false
        sonOkuma = 0
        uyanik = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "yetisir:takip").apply { acquire(3 * 3_600_000L) }
        ip = HandlerThread("takip").also { it.start(); isci = Handler(it.looper) }
        isci.post {
            veri = Veri(JSONObject(varlik("veri.json")))
            model = modelYukle()
            val t = System.currentTimeMillis()
            cik?.let { cikici = Cikici(it, model, t) } ?: run { izleyici = Izleyici(veri, model, istek!!, t) }
            if (cikici == null) konumBaslat()             // evdeyken GPS açılmaz
            tur.run()
        }
        return START_NOT_STICKY
    }

    /** Ekranın soracağı durum; uzun yol verisi içinde taşınmaz */
    private fun durumYaz(o: JSONObject, cikAni: Long? = null) {
        val k = JSONObject()
        for (a in o.keys()) if (a != "yol" && a != "devam") k.put(a, o.get(a))
        cik?.let { k.put("cikDk", zaman(cikAni ?: it.cik).dk) }
        durum = k.put("bildirim", bildirimAcik()).toString()
    }

    private val tur = object : Runnable {
        override fun run() {
            if (bitti) return
            val t = System.currentTimeMillis()
            // Çıkışa daha çok varken belediyenin servisine dakikada bir bakmak yeter
            val uzak = cikici != null && cik!!.cik - t > 900_000
            if (t - sonOkuma > (if (uzak) 55_000 else 19_000)) { sonOkuma = t; oku() }
            adim()
            if (!bitti) isci.postDelayed(this, 10_000)
        }
    }

    private fun adim() {
        val t = System.currentTimeMillis()
        val y = getSystemService(NotificationManager::class.java)
        cikici?.let { c ->
            val d = c.hesapla(t)
            y.notify(NO, cikBildirim(d))
            d.uyari?.let { uyar(it, d.hafif) }
            if (!d.bitti) { durumYaz(JSONObject().put("mod", "cik").put("ad", cik!!.ad), d.cikAni); return }
            // Otobüs duraktan geçti: bindi sayılır, iniş aynı otobüsle izlenir
            val o = devam
            if (!d.bindi || c.no == 0 || o == null) { kapat(); return }
            o.put("oto", c.no)
            istek = Istek(o)
            cik = null; cikici = null
            izleyici = Izleyici(veri, model, istek!!, t)
            durumYaz(o)
            sonOkuma = 0
            konumBaslat()
        }
        val d = izleyici.hesapla(t)
        y.notify(NO, bildirim(d))
        d.uyari?.let { uyar(it, false) }
        if (d.bitti) kapat()
    }

    /** Belediyenin açık servisi; dakikada bir yenilenir */
    private fun oku() {
        val hat = cik?.hat ?: istek?.hat ?: 0
        if (hat == 0) return
        try {
            val c = URL("${SERVIS.ifEmpty { "https://openapi.izmir.bel.tr" }}/api/iztek/hatotobuskonumlari/$hat").openConnection() as HttpURLConnection
            c.connectTimeout = 8000; c.readTimeout = 8000; c.useCaches = false
            try {
                if (c.responseCode != 200) return
                val j = JSONObject(c.inputStream.bufferedReader().readText())
                if (!j.optBoolean("HataVarMi")) j.optJSONArray("HatOtobusKonumlari")?.let { val t = System.currentTimeMillis(); cikici?.belediye(it, t) ?: izleyici.belediye(it, t) }
            } finally { c.disconnect() }
        } catch (_: Exception) { /* bağlantı yok: sonraki turda yeniden denenir, uzarsa izleyici haber verir */ }
    }

    /* ---- Telefonun kendi yeri ---- */
    private fun izinVar(ad: String) = checkSelfPermission(ad) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    private fun konumBaslat() {
        if (arka || !izinVar(permission.ACCESS_FINE_LOCATION)) return
        val y = getSystemService(LocationManager::class.java)
        val s = if (Build.VERSION.SDK_INT >= 31 && y.hasProvider(LocationManager.FUSED_PROVIDER)) LocationManager.FUSED_PROVIDER else LocationManager.GPS_PROVIDER
        try { if (y.allProviders.contains(s)) y.requestLocationUpdates(s, 5000L, 0f, this, ip!!.looper) } catch (_: Exception) { }
    }

    override fun onLocationChanged(k: Location) {
        if (bitti || cikici != null || !::izleyici.isInitialized) return
        val once = izleyici.icinde
        izleyici.telefon(k.latitude, k.longitude, k.accuracy.toDouble(), System.currentTimeMillis())
        if (izleyici.icinde && !once) adim()
    }
    override fun onProviderDisabled(ad: String) {}
    override fun onProviderEnabled(ad: String) {}
    @Deprecated("Eski sürümler çağırıyor") override fun onStatusChanged(ad: String?, d: Int, b: Bundle?) {}

    /* ---- Bildirimler ---- */
    private fun kanallar() {
        val y = getSystemService(NotificationManager::class.java)
        y.createNotificationChannel(NotificationChannel(SESSIZ, "Otobüs takibi", NotificationManager.IMPORTANCE_LOW).apply { description = "Otobüsün nerede olduğunu gösterir, ses çıkarmaz"; setShowBadge(false) })
        y.createNotificationChannel(NotificationChannel(UYARI, "Çıkma, inme ve tren uyarıları", NotificationManager.IMPORTANCE_HIGH).apply { description = "Evden çıkma vaktinde, durağa yaklaşınca ve tren kaçacaksa çalar"; enableVibration(true); vibrationPattern = TITRE })
        y.createNotificationChannel(NotificationChannel(HAZIRLIK, "Çıkmaya hazırlan", NotificationManager.IMPORTANCE_HIGH).apply { description = "Çıkmadan on dakika önce ve otobüs gecikince kısaca haber verir"; enableVibration(true); vibrationPattern = KISA })
    }

    private fun bildirimAcik() = getSystemService(NotificationManager::class.java).areNotificationsEnabled()

    private fun ac() = PendingIntent.getActivity(this, 0, Intent(this, AnaEkran::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)

    private fun taban(kanal: String) = Notification.Builder(this, kanal).setSmallIcon(R.drawable.bildirim).setContentIntent(ac()).setVisibility(Notification.VISIBILITY_PUBLIC)

    private fun bitirDugme() = Notification.Action.Builder(null, "Bitir", PendingIntent.getService(this, 1, Intent(this, Takip::class.java).setAction(BITIR), PendingIntent.FLAG_IMMUTABLE)).build()

    /** Evden çıkışa geri sayan bildirim */
    private fun cikBildirim(d: CikDurum?): Notification {
        val c = cik!!
        val ani = d?.cikAni ?: c.cik
        val b = taban(SESSIZ).setOngoing(true).setOnlyAlertOnce(true).setColor(0xFF0A7A4C.toInt()).setCategory(Notification.CATEGORY_NAVIGATION)
            .setContentTitle(d?.baslik ?: "${saatYaz(zaman(ani).dk)} çıkış").setContentText(d?.metin ?: "${c.ad}, ${c.durak}").setSubText("${c.ad}, ${c.durak}").addAction(bitirDugme())
        if (ani > System.currentTimeMillis()) b.setShowWhen(true).setWhen(ani).setUsesChronometer(true).setChronometerCountDown(true) else b.setShowWhen(false)
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        if (Build.VERSION.SDK_INT >= 36) {
            b.setStyle(Notification.BigTextStyle().bigText(d?.metin ?: ""))
            b.extras.putBoolean("android.requestPromotedOngoing", true)
            b.setShortCriticalText(if (d == null || d.baslik == "Şimdi çık") "Çık" else saatYaz(zaman(ani).dk))
        } else b.setStyle(Notification.BigTextStyle().bigText(d?.metin ?: "")).setColorized(true)
        return b.build()
    }

    private fun bildirim(d: Durum?): Notification {
        val istek = istek!!
        val renk = when (d?.hal) { Hal.SARI -> 0xFFF6B50D.toInt(); Hal.KIRMIZI -> 0xFFC4311D.toInt(); else -> 0xFF0A7A4C.toInt() }
        val metin = d?.metin ?: "Otobüsün yeri bekleniyor."
        val b = taban(SESSIZ).setOngoing(true).setOnlyAlertOnce(true).setColor(renk).setCategory(Notification.CATEGORY_NAVIGATION)
            .setContentTitle(d?.baslik ?: "${istek.hat} izleniyor").setContentText(metin).setSubText("${istek.hat}, ${istek.durak}")
            .addAction(bitirDugme())
        // Trenin kalkışına geri sayım
        if (d?.trenAni != null && d.trenAni > System.currentTimeMillis()) b.setShowWhen(true).setWhen(d.trenAni).setUsesChronometer(true).setChronometerCountDown(true) else b.setShowWhen(false)
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        val oran = ((d?.oran ?: 0.0) * 1000).roundToInt()
        if (Build.VERSION.SDK_INT >= 36) {
            // Android 16: yol çizgisi üzerinde ilerleyen otobüs; durum çubuğunda da görünür
            b.setStyle(Notification.ProgressStyle().setStyledByProgress(true).setProgress(oran).setProgressTrackerIcon(Icon.createWithResource(this, R.drawable.otobus)).setProgressSegments(listOf(Notification.ProgressStyle.Segment(1000).setColor(renk))))
            b.extras.putBoolean("android.requestPromotedOngoing", true)
            d?.kalanDk?.let { b.setShortCriticalText("${it.roundToInt()} dk") }
        } else b.setStyle(Notification.BigTextStyle().bigText(metin)).setProgress(1000, oran, false).setColorized(true)
        return b.build()
    }

    private fun uyar(u: Uyari, hafif: Boolean) {
        getSystemService(NotificationManager::class.java).notify(if (hafif) NO + 2 else NO + 1, taban(if (hafif) HAZIRLIK else UYARI).setContentTitle(u.baslik).setContentText(u.metin).setStyle(Notification.BigTextStyle().bigText(u.metin)).setColor(0xFF0A7A4C.toInt()).setAutoCancel(true).setCategory(Notification.CATEGORY_ALARM).build())
        // Telefon sessizdeyken ya da bildirim kapalıyken de titresin
        val v = if (Build.VERSION.SDK_INT >= 31) getSystemService(VibratorManager::class.java).defaultVibrator else @Suppress("DEPRECATION") (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator)
        val e = VibrationEffect.createWaveform(if (hafif) KISA else TITRE, -1)
        if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
        else @Suppress("DEPRECATION") v.vibrate(e, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
    }

    /* ---- Açılış, kapanış ---- */
    private fun on() {
        if (istek == null && cik == null) istek = Istek(JSONObject("""{"hat":0,"yon":1,"oto":0,"s":1,"durak":"","tur":"izban","ist":4,"yuru":0}"""))
        kanallar()
        val b = if (cik != null) cikBildirim(null) else bildirim(null)
        when {
            Build.VERSION.SDK_INT >= 29 -> startForeground(NO, b, if (!arka && izinVar(permission.ACCESS_FINE_LOCATION)) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
            else -> startForeground(NO, b)
        }
    }

    private fun kapat() { if (cikten) Kurulu.sil(this); temizle(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }

    private fun temizle() {
        bitti = true
        durum = ""
        getSystemService(LocationManager::class.java).removeUpdates(this)
        ip?.quitSafely(); ip = null
        uyanik?.let { if (it.isHeld) it.release() }; uyanik = null
    }

    override fun onDestroy() { temizle(); super.onDestroy() }
    override fun onTimeout(no: Int, tur: Int) = kapat()

    /* ---- Dosyalar ---- */
    private fun varlik(ad: String) = assets.open(ad).bufferedReader().use { it.readText() }

    /** Her gece yeniden eğitilen model; indirilemezse son indirilen, o da yoksa uygulamayla gelen */
    private fun modelYukle(): Model {
        val f = File(filesDir, "model.json")
        try {
            val c = URL("https://raw.githubusercontent.com/BaranKaplan35/izmir-gecikme/main/uygulama/model.json").openConnection() as HttpURLConnection
            c.connectTimeout = 4000; c.readTimeout = 4000
            if (c.responseCode == 200) { val m = c.inputStream.bufferedReader().readText(); val y = Model(JSONObject(m)); f.writeText(m); return y }
        } catch (_: Exception) { }
        return try { Model(JSONObject(f.readText())) } catch (_: Exception) { Model(JSONObject(varlik("model.json"))) }
    }

    companion object {
        /** Ekranın sorduğu durum: takip varsa isteğin kendisi, yoksa boş */
        @Volatile var durum = ""
        /** Son başlatma isteği; servis ayağa kalkana kadar ikinci kez istenmesin */
        @Volatile var sonBaslat = -60_000L
            private set
        private const val ISTEK = "istek"
        private const val BITIR = "bitir"
        private const val SESSIZ = "takip"
        private const val UYARI = "uyari"
        private const val HAZIRLIK = "hazirlik"
        private const val ARKA = "arka"
        private const val NO = 1
        private val TITRE = longArrayOf(0, 450, 180, 450, 180, 900)
        private val KISA = longArrayOf(0, 220, 120, 220)
        /** Yalnızca öykünücüdeki denemede doldurulur: belediyenin yerine geçen sahte servis */
        @Volatile var SERVIS = ""

        fun baslat(c: Context, istek: String, arka: Boolean = false) { sonBaslat = SystemClock.elapsedRealtime(); c.startForegroundService(Intent(c, Takip::class.java).putExtra(ISTEK, istek).putExtra(ARKA, arka)) }
        fun bitir(c: Context) { sonBaslat = -60_000L; c.stopService(Intent(c, Takip::class.java)) }
    }
}
