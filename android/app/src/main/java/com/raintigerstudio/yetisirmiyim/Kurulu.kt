package com.raintigerstudio.yetisirmiyim

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock
import org.json.JSONObject

/**
 * Çıkma vakti isteği yolculuk bitene kadar saklanır. Çıkışa daha çok varsa servis boşuna çalışmaz: 40 dakika kala alarm çalar, otobüsü izlemeye o
 * zaman başlanır. Servis çalışırken de çıkıştan dört dakika önceye bir alarm daha kurulur: telefon uygulamayı kapattıysa izleme oradan sürer.
 */
object Kurulu {
    const val ONCE = 40 * 60_000L
    private const val SON = 4 * 60_000L
    private fun p(c: Context) = c.getSharedPreferences("kurulu", Context.MODE_PRIVATE)
    private fun niyet(c: Context) = PendingIntent.getBroadcast(c, 7, Intent(c, Calar::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    private fun alarm(c: Context, t: Long) {
        val a = c.getSystemService(AlarmManager::class.java)
        if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, niyet(c)) else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, niyet(c))
    }

    fun kur(c: Context, j: String) {
        val cik = JSONObject(j).getLong("cik")
        p(c).edit().putString("istek", j).putLong("cik", cik).commit()
        surdur(c, false)
    }

    /** Vakti geldiyse izlemeyi başlatır, gelmediyse alarmı kurar. Çalışan izlemeye dokunmaz. */
    fun surdur(c: Context, arka: Boolean) {
        val j = istek(c) ?: return
        val simdi = System.currentTimeMillis()
        val cik = p(c).getLong("cik", 0)
        if (cik < simdi - 600_000) { if (Takip.durum.isEmpty()) sil(c); return }
        if (cik - simdi > ONCE) { alarm(c, cik - ONCE); return }
        if (cik - simdi > SON + 60_000) alarm(c, cik - SON)
        if (Takip.durum.isEmpty() && SystemClock.elapsedRealtime() - Takip.sonBaslat > 8_000) try { Takip.baslat(c, j, arka) } catch (_: Exception) { alarm(c, simdi + 5_000) /* sistem izin vermedi: alarmdan başlatmak serbest */ }
    }

    fun sil(c: Context) { p(c).edit().clear().commit(); c.getSystemService(AlarmManager::class.java).cancel(niyet(c)) }

    /** Kişi başka bir otobüsü elle izlemeye başladıysa yakındaki çıkış uyarısı artık gereksizdir */
    fun yakiniSil(c: Context) { val cik = p(c).getLong("cik", 0); if (cik != 0L && cik - System.currentTimeMillis() < ONCE) sil(c) }

    fun istek(c: Context): String? = p(c).getString("istek", null)

    /** Ekranın soracağı durum: kurulu ama izleme henüz başlamamış. İzleme yarıda kesilmişse buradan sürer. */
    fun durum(c: Context): String {
        val cik = p(c).getLong("cik", 0)
        if (cik == 0L) return ""
        val kala = cik - System.currentTimeMillis()
        if (kala < -600_000) { sil(c); return "" }
        if (kala <= ONCE) surdur(c, false)
        return JSONObject().put("mod", "cik").put("cikDk", zaman(cik).dk).put("bekliyor", true).toString()
    }
}

/** Alarm çalınca izlemeyi başlatır ya da sürdürür; telefon yeniden açılınca alarmı yeniden kurar */
class Calar : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) = Kurulu.surdur(c, true)
}
