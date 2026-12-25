package com.raintigerstudio.yetisirmiyim

import android.Manifest.permission
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import java.io.ByteArrayInputStream
import java.io.IOException
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Uygulamanın tek ekranı. Sayfalar uygulamanın içinden açılır; canlı konumlar internetten gelir. */
class AnaEkran : Activity() {
    private lateinit var web: WebView
    private var ust = 0
    private var alt = 0
    private var hazir = false
    private var klavye = 0
    private var bekleyenTakip: String? = null
    private var bekleyenCik: String? = null
    private var konumSoran: GeolocationPermissions.Callback? = null
    private var konumKok = ""
    private var geri: OnBackInvokedCallback? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        kenardanKenara()
        web = WebView(this)
        web.setBackgroundColor(getColor(R.color.zemin))
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.isVerticalScrollBarEnabled = false
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            // Büyük yazı ayarı korunur ama ekranı bozacak kadar büyümez
            textZoom = min(118, (resources.configuration.fontScale * 100).roundToInt())
        }
        if (BuildConfig.DENEME) {
            WebView.setWebContentsDebuggingEnabled(true)
            Takip.SERVIS = intent.getStringExtra("servis") ?: Takip.SERVIS
            web.settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        }
        web.addJavascriptInterface(Kopru(), "Telefon")
        web.webViewClient = Sayfalar()
        web.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(kok: String, cevap: GeolocationPermissions.Callback) {
                if (izinVar(permission.ACCESS_FINE_LOCATION)) { cevap.invoke(kok, true, false); return }
                konumSoran = cevap; konumKok = kok
                requestPermissions(arrayOf(permission.ACCESS_FINE_LOCATION, permission.ACCESS_COARSE_LOCATION), KONUM)
            }
        }
        setContentView(web, ViewGroup.LayoutParams(-1, -1))
        web.setOnApplyWindowInsetsListener { _, i -> bosluklar(i); i }
        web.loadUrl(ACILIS)

        // Açılış simgesi, sayfa çizilene kadar kalsın; bir aksilik olursa en çok iki saniye
        val t0 = SystemClock.uptimeMillis()
        web.viewTreeObserver.addOnPreDrawListener(object : ViewTreeObserver.OnPreDrawListener {
            override fun onPreDraw(): Boolean {
                if (!hazir && SystemClock.uptimeMillis() - t0 < 2000) { web.postInvalidateDelayed(30); return false }
                web.viewTreeObserver.removeOnPreDrawListener(this)
                return true
            }
        })
    }

    override fun onResume() { super.onResume(); web.onResume(); olay("takip") }
    override fun onPause() { web.onPause(); super.onPause() }
    override fun onDestroy() { web.destroy(); super.onDestroy() }

    /* ---- Geri tuşu: önce sayfalar arasında geri gider, ilk sayfadaysa uygulamadan çıkar ---- */
    @Deprecated("Android 12 ve öncesi")
    @Suppress("DEPRECATION")
    override fun onBackPressed() { if (web.canGoBack()) web.goBack() else super.onBackPressed() }

    /** Android 13 ve sonrası. Geri gidilecek sayfa yoksa kayıt kaldırılır ki sistem uygulamadan çıkışı kendi hareketiyle göstersin. */
    private fun geriAyarla() {
        if (Build.VERSION.SDK_INT < 33) return
        val d = onBackInvokedDispatcher
        if (web.canGoBack() && geri == null) {
            geri = OnBackInvokedCallback { if (web.canGoBack()) web.goBack() else finish() }.also { d.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, it) }
        } else if (!web.canGoBack()) { geri?.let { d.unregisterOnBackInvokedCallback(it) }; geri = null }
    }

    /* ---- Ekran saat ve gezinme çubuğunun altına kadar uzanır; boşluğu sayfa kendi bırakır ---- */
    private fun kenardanKenara() {
        window.decorView                                     // önce pencere kurulsun; yoksa tema aşağıdaki ayarları ezer
        window.attributes.layoutInDisplayCutoutMode = if (Build.VERSION.SDK_INT >= 30) WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS else if (Build.VERSION.SDK_INT >= 28) WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES else 0
        if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false)
        cubuk(gece(), gece())
    }

    private fun gece() = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES

    private fun bosluklar(i: WindowInsets) {
        val d = resources.displayMetrics.density
        val u: Int
        val a: Int
        var k = 0
        if (Build.VERSION.SDK_INT >= 30) {
            val x = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            u = x.top; a = x.bottom; k = max(0, i.getInsets(WindowInsets.Type.ime()).bottom - x.bottom)
        } else @Suppress("DEPRECATION") { u = i.systemWindowInsetTop; a = i.systemWindowInsetBottom }
        val yu = (u / d).roundToInt()
        val ya = (a / d).roundToInt()
        val yk = (k / d).roundToInt()
        if (yu != ust || ya != alt || yk != klavye) { ust = yu; alt = ya; klavye = yk; olay("bosluk") }
    }

    private var ustAcik = false
    private var altAcik = false

    /** Çubuklardaki yazı ve simgeler: açık renk mi olsun */
    private fun cubuk(ustA: Boolean, altA: Boolean) {
        ustAcik = ustA; altAcik = altA
        if (Build.VERSION.SDK_INT >= 30) {
            val u = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
            val a = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.decorView.windowInsetsController?.setSystemBarsAppearance((if (ustA) 0 else u) or (if (altA) 0 else a), u or a)
        } else @Suppress("DEPRECATION") {
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
                (if (ustA) 0 else View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR) or (if (altA) 0 else View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR)
        }
    }

    override fun onWindowFocusChanged(odak: Boolean) { super.onWindowFocusChanged(odak); if (odak) cubuk(ustAcik, altAcik) }

    private fun olay(ad: String) = web.evaluateJavascript("window.telefonOlay&&telefonOlay('$ad')", null)
    private fun izinVar(ad: String) = checkSelfPermission(ad) == PackageManager.PERMISSION_GRANTED

    /* ---- Takip ---- */
    private fun takipIste(j: String) {
        Kurulu.yakiniSil(this)
        val eksik = ArrayList<String>()
        if (Build.VERSION.SDK_INT >= 33 && !izinVar(permission.POST_NOTIFICATIONS)) eksik += permission.POST_NOTIFICATIONS
        if (!izinVar(permission.ACCESS_FINE_LOCATION)) { eksik += permission.ACCESS_FINE_LOCATION; eksik += permission.ACCESS_COARSE_LOCATION }
        if (eksik.isEmpty()) { Takip.baslat(this, j); return }
        bekleyenTakip = j
        requestPermissions(eksik.toTypedArray(), TAKIP)
    }

    /** Çıkma vakti için yalnızca bildirim izni gerekir */
    private fun cikIste(j: String) {
        if (Build.VERSION.SDK_INT >= 33 && !izinVar(permission.POST_NOTIFICATIONS)) { bekleyenCik = j; requestPermissions(arrayOf(permission.POST_NOTIFICATIONS), CIK); return }
        Kurulu.kur(this, j)
        olay("takip")
    }

    override fun onRequestPermissionsResult(kod: Int, izinler: Array<out String>, sonuc: IntArray) {
        if (kod == CIK) bekleyenCik?.let { bekleyenCik = null; Kurulu.kur(this, it); olay("takip") }
        // İzin verilmese de takip başlar: konum yoksa belediyenin verisi, bildirim yoksa titreşim kalır
        if (kod == TAKIP) bekleyenTakip?.let { bekleyenTakip = null; Takip.baslat(this, it); olay("takip") }
        if (kod == KONUM) { konumSoran?.invoke(konumKok, izinVar(permission.ACCESS_FINE_LOCATION), false); konumSoran = null }
    }

    /** Sayfanın çağırabildiği işler (uygulama/js/uyg.js içindeki TEL) */
    @Suppress("unused")
    private inner class Kopru {
        @JavascriptInterface fun surum() = BuildConfig.VERSION_CODE
        @JavascriptInterface fun surumAdi(): String = BuildConfig.VERSION_NAME
        @JavascriptInterface fun bosluk() = "$ust,$alt,$klavye"
        @JavascriptInterface fun servis(): String = Takip.SERVIS
        @JavascriptInterface fun hazir() { hazir = true }
        /** Sefer sayarken ekran kendiliğinden kapanmasın */
        @JavascriptInterface fun ekranAcik(a: Boolean) = runOnUiThread { if (a) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
        @JavascriptInterface fun cubuk(ustA: Boolean, altA: Boolean) = runOnUiThread { this@AnaEkran.cubuk(ustA, altA) }
        @JavascriptInterface fun takip(): String = Takip.durum.ifEmpty { Kurulu.durum(this@AnaEkran) }
        @JavascriptInterface fun takipBaslat(j: String) = runOnUiThread { takipIste(j) }
        @JavascriptInterface fun takipBitir() = runOnUiThread { Kurulu.sil(this@AnaEkran); Takip.bitir(this@AnaEkran) }
        @JavascriptInterface fun cikBaslat(j: String) = runOnUiThread { cikIste(j) }
        @JavascriptInterface fun paylas(ad: String, metin: String) = runOnUiThread {
            startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, ad).putExtra(Intent.EXTRA_TEXT, metin), ad))
        }
    }

    private inner class Sayfalar : WebViewClient() {
        override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? {
            if (r.url.host != KOK) return null
            val yol = r.url.path.orEmpty().trimStart('/').ifEmpty { "index.html" }
            return try {
                WebResourceResponse(TUR[yol.substringAfterLast('.')] ?: "application/octet-stream", "utf-8", 200, "OK", mapOf("Cache-Control" to "no-store"), assets.open(yol))
            } catch (_: IOException) { WebResourceResponse("text/plain", "utf-8", 404, "Yok", emptyMap(), ByteArrayInputStream(ByteArray(0))) }
        }

        override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
            if (r.url.host == KOK) return false
            try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(r.url.toString()))) } catch (_: Exception) { }
            return true
        }

        // Geçmiş listesi bu çağrıdan hemen sonra güncelleniyor; bir an bekle
        override fun doUpdateVisitedHistory(v: WebView, adres: String, yeniden: Boolean) { v.postDelayed({ geriAyarla() }, 60) }
        override fun onPageFinished(v: WebView, adres: String) = geriAyarla()
    }

    private companion object {
        const val KOK = "appassets.androidplatform.net"          // Android'in uygulama içi sayfalara ayırdığı adres; internete çıkmaz
        const val ACILIS = "https://$KOK/"
        const val TAKIP = 1
        const val KONUM = 2
        const val CIK = 3
        val TUR = mapOf("html" to "text/html", "js" to "text/javascript", "css" to "text/css", "json" to "application/json", "woff2" to "font/woff2", "png" to "image/png", "svg" to "image/svg+xml", "txt" to "text/plain")
    }
}
