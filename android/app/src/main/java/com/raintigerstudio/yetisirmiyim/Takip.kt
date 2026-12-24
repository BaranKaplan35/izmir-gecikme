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
 * "İnerken haber ver": ekran kapalıyken otobüsü izler, durağa iki dakika kala titrer, tren kaçacaksa haber verir.
 * Yer iki yerden gelir: belediyenin servisi ve izin varsa telefonun GPS'i. Konum telefondan çıkmaz.
 */
class Takip : Service(), LocationListener {
    private lateinit var izleyici: Izleyici
    private lateinit var istek: Istek
    private lateinit var isci: Handler
    private var ip: HandlerThread? = null
    private var uyanik: PowerManager.WakeLock? = null
    private var sonOkuma = 0L
    private var bitti = false

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, bayrak: Int, no: Int): Int {
        val j = i?.getStringExtra(ISTEK)
        if (i?.action == BITIR || j == null) { on(); kapat(); return START_NOT_STICKY }
        temizle()
        istek = Istek(JSONObject(j))
        kanallar()
        on()
        durum = JSONObject(j).put("bildirim", bildirimAcik()).toString()
        bitti = false
        sonOkuma = 0
        uyanik = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "yetisir:takip").apply { acquire(3 * 3_600_000L) }
        ip = HandlerThread("takip").also { it.start(); isci = Handler(it.looper) }
        isci.post {
            izleyici = Izleyici(Veri(JSONObject(varlik("veri.json"))), modelYukle(), istek, System.currentTimeMillis())
            konumBaslat()
            tur.run()
        }
        return START_NOT_STICKY
    }

    private val tur = object : Runnable {
        override fun run() {
            if (bitti) return
            val t = System.currentTimeMillis()
            if (t - sonOkuma > 19_000) { sonOkuma = t; oku() }
            adim()
            if (!bitti) isci.postDelayed(this, 10_000)
        }
    }

    private fun adim() {
        val d = izleyici.hesapla(System.currentTimeMillis())
        getSystemService(NotificationManager::class.java).notify(NO, bildirim(d))
        d.uyari?.let { uyar(it) }
        if (d.bitti) kapat()
    }

    /** Belediyenin açık servisi; dakikada bir yenilenir */
    private fun oku() {
        try {
            val c = URL("https://openapi.izmir.bel.tr/api/iztek/hatotobuskonumlari/${istek.hat}").openConnection() as HttpURLConnection
            c.connectTimeout = 8000; c.readTimeout = 8000; c.useCaches = false
            try {
                if (c.responseCode != 200) return
                val j = JSONObject(c.inputStream.bufferedReader().readText())
                if (!j.optBoolean("HataVarMi")) j.optJSONArray("HatOtobusKonumlari")?.let { izleyici.belediye(it, System.currentTimeMillis()) }
            } finally { c.disconnect() }
        } catch (_: Exception) { /* bağlantı yok: sonraki turda yeniden denenir, uzarsa izleyici haber verir */ }
    }

    /* ---- Telefonun kendi yeri ---- */
    private fun izinVar(ad: String) = checkSelfPermission(ad) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    private fun konumBaslat() {
        if (!izinVar(permission.ACCESS_FINE_LOCATION)) return
        val y = getSystemService(LocationManager::class.java)
        val s = if (Build.VERSION.SDK_INT >= 31 && y.hasProvider(LocationManager.FUSED_PROVIDER)) LocationManager.FUSED_PROVIDER else LocationManager.GPS_PROVIDER
        try { if (y.allProviders.contains(s)) y.requestLocationUpdates(s, 5000L, 0f, this, ip!!.looper) } catch (_: Exception) { }
    }

    override fun onLocationChanged(k: Location) {
        if (bitti || !::izleyici.isInitialized) return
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
        y.createNotificationChannel(NotificationChannel(UYARI, "İnme ve tren uyarıları", NotificationManager.IMPORTANCE_HIGH).apply { description = "Durağa yaklaşınca ve tren kaçacaksa çalar"; enableVibration(true); vibrationPattern = TITRE })
    }

    private fun bildirimAcik() = getSystemService(NotificationManager::class.java).areNotificationsEnabled()

    private fun ac() = PendingIntent.getActivity(this, 0, Intent(this, AnaEkran::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)

    private fun taban(kanal: String) = Notification.Builder(this, kanal).setSmallIcon(R.drawable.bildirim).setContentIntent(ac()).setVisibility(Notification.VISIBILITY_PUBLIC)

    private fun bildirim(d: Durum?): Notification {
        val renk = when (d?.hal) { Hal.SARI -> 0xFFF6B50D.toInt(); Hal.KIRMIZI -> 0xFFC4311D.toInt(); else -> 0xFF0A7A4C.toInt() }
        val metin = d?.metin ?: "Otobüsün yeri bekleniyor."
        val b = taban(SESSIZ).setOngoing(true).setOnlyAlertOnce(true).setColor(renk).setCategory(Notification.CATEGORY_NAVIGATION)
            .setContentTitle(d?.baslik ?: "${istek.hat} izleniyor").setContentText(metin).setSubText("${istek.hat}, ${istek.durak}")
            .addAction(Notification.Action.Builder(null, "Takibi bitir", PendingIntent.getService(this, 1, Intent(this, Takip::class.java).setAction(BITIR), PendingIntent.FLAG_IMMUTABLE)).build())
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

    private fun uyar(u: Uyari) {
        getSystemService(NotificationManager::class.java).notify(NO + 1, taban(UYARI).setContentTitle(u.baslik).setContentText(u.metin).setStyle(Notification.BigTextStyle().bigText(u.metin)).setColor(0xFF0A7A4C.toInt()).setAutoCancel(true).setCategory(Notification.CATEGORY_ALARM).build())
        // Telefon sessizdeyken ya da bildirim kapalıyken de titresin
        val v = if (Build.VERSION.SDK_INT >= 31) getSystemService(VibratorManager::class.java).defaultVibrator else @Suppress("DEPRECATION") (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator)
        val e = VibrationEffect.createWaveform(TITRE, -1)
        if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
        else @Suppress("DEPRECATION") v.vibrate(e, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
    }

    /* ---- Açılış, kapanış ---- */
    private fun on() {
        if (!::istek.isInitialized) istek = Istek(JSONObject("""{"hat":0,"yon":1,"oto":0,"s":1,"durak":"","tur":"izban","ist":4,"yuru":0}"""))
        kanallar()
        val b = bildirim(null)
        when {
            Build.VERSION.SDK_INT >= 29 -> startForeground(NO, b, if (izinVar(permission.ACCESS_FINE_LOCATION)) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
            else -> startForeground(NO, b)
        }
    }

    private fun kapat() { temizle(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }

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
            private set
        private const val ISTEK = "istek"
        private const val BITIR = "bitir"
        private const val SESSIZ = "takip"
        private const val UYARI = "uyari"
        private const val NO = 1
        private val TITRE = longArrayOf(0, 450, 180, 450, 180, 900)

        fun baslat(c: Context, istek: String) { c.startForegroundService(Intent(c, Takip::class.java).putExtra(ISTEK, istek)) }
        fun bitir(c: Context) { c.stopService(Intent(c, Takip::class.java)) }
    }
}
