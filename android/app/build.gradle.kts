import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Ekranlar sitedekiyle aynı dosyalar: uygulamanın içine kopyalanır, internetsiz de açılır
val ekranlar = tasks.register<Sync>("ekranlariKopyala") {
    from("../../uygulama") { exclude("indir/**", "sw.js", "simge/**", "manifest.webmanifest") }
    into(layout.buildDirectory.dir("ekranlar"))
}
tasks.named("preBuild") { dependsOn(ekranlar) }

android {
    namespace = "com.raintigerstudio.yetisirmiyim"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.raintigerstudio.yetisirmiyim"
        minSdk = 26
        targetSdk = 36
        versionCode = 12
        versionName = "0.5.3"
        // Yalnızca öykünücüdeki denemede açılır: ekranın içi dışarıdan sorulabilsin
        buildConfigField("boolean", "DENEME", "${project.hasProperty("deneme")}")
        manifestPlaceholders["duzMetin"] = "${project.hasProperty("deneme")}"      // yalnız denemedeki sahte servis http kullanır
    }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("ekranlar"))
    buildFeatures { buildConfig = true }
    // İmza anahtarı depoda durmaz; yolu ve parolası ortamdan gelir
    val anahtar = System.getenv("YM_ANAHTAR")
    if (anahtar != null) signingConfigs.create("yayin") {
        storeFile = file(anahtar); storePassword = System.getenv("YM_PAROLA"); keyAlias = "yetisir"; keyPassword = System.getenv("YM_PAROLA")
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = if (anahtar != null) signingConfigs["yayin"] else signingConfigs["debug"]
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    testOptions { unitTests.all { it.testLogging { showStandardStreams = true }; it.environment("YM_KOK", file("../..").canonicalPath); it.outputs.upToDateWhen { false } } }
}
kotlin { compilerOptions { jvmTarget = JvmTarget.JVM_17 } }

dependencies {
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
