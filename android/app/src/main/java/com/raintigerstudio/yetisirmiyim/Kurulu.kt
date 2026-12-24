package com.raintigerstudio.yetisirmiyim

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

/**
 * Çıkışa daha çok varsa servis boşuna çalışmaz: istek saklanır, çıkıştan 40 dakika önce alarm çalar ve otobüsü izlemeye o zaman başlanır.
 */
object Kurulu {
    const val ONCE = 40 * 60_000L
    private fun p(c: Context) = c.getSharedPreferences("kurulu", Context.MODE_PRIVATE)
    private fun niyet(c: Context) = PendingIntent.getBroadcast(c, 7, Intent(c, Calar::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    fun kur(c: Context, j: String) {
        val o = JSONObject(j)
        val cik = o.getLong("cik")
        p(c).edit().putString("istek", j).putLong("cik", cik).apply()
        if (cik - System.currentTimeMillis() <= ONCE) { sil(c); Takip.baslat(c, j); return }
        val a = c.getSystemService(AlarmManager::class.java)
        val tam = Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()
        if (tam) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cik - ONCE, niyet(c)) else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cik - ONCE, niyet(c))
    }

    fun sil(c: Context) { p(c).edit().clear().apply(); c.getSystemService(AlarmManager::class.java).cancel(niyet(c)) }

    fun istek(c: Context): String? = p(c).getString("istek", null)

    /** Ekranın soracağı durum: kurulu ama henüz başlamamış */
    fun durum(c: Context): String {
        val cik = p(c).getLong("cik", 0)
        if (cik == 0L) return ""
        if (cik < System.currentTimeMillis() - 600_000) { sil(c); return "" }
        return JSONObject().put("mod", "cik").put("cikDk", zaman(cik).dk).put("bekliyor", true).toString()
    }
}

/** Alarm çalınca izlemeyi başlatır; telefon yeniden açılınca alarmı yeniden kurar */
class Calar : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val j = Kurulu.istek(c) ?: return
        val cik = JSONObject(j).getLong("cik")
        if (cik < System.currentTimeMillis() - 600_000) { Kurulu.sil(c); return }
        if (i.action == Intent.ACTION_BOOT_COMPLETED) { if (cik - System.currentTimeMillis() > Kurulu.ONCE) Kurulu.kur(c, j); return }
        Kurulu.sil(c)
        try { Takip.baslat(c, j, true) } catch (_: Exception) { /* sistem izin vermediyse ekran açılınca yeniden kurulur */ }
    }
}
