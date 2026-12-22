plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
}

kotlin {
    androidTarget {
        compilations.all {
            kotlinOptions { jvmTarget = "17" }
        }
    }
    sourceSets {
        androidMain.dependencies {
            implementation(project(":shared"))
            implementation(libs.androidx.activity.compose)
            implementation(libs.androidx.core.ktx)
            implementation(libs.koin.android)
            implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.4")
        }
    }
}

android {
    namespace = "com.upstyle.bizgrow.android"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.upstyle.bizgrow"
        minSdk = 24
        targetSdk = 35
        // Play Store & pembaruan APK butuh angka yang selalu naik: CI mengisinya dengan nomor build
        versionCode = System.getenv("BIZGROW_VERSION_CODE")?.toIntOrNull() ?: 1
        versionName = "1.1"
        // Alamat server bawaan: -Pbizgrow.serverUrl=https://… atau env BIZGROW_SERVER_URL (selain itu server produksi)
        val serverUrl = (project.findProperty("bizgrow.serverUrl") as String?) ?: System.getenv("BIZGROW_SERVER_URL") ?: "https://bizgrows-ten.vercel.app"
        buildConfigField("String", "SERVER_URL", "\"$serverUrl\"")
    }
    buildFeatures { buildConfig = true }
    // Kunci rilis tidak disimpan di repo. Tanpa keempat env ini, APK rilis tetap jadi tetapi belum bertanda tangan.
    val berkasKunci = System.getenv("BIZGROW_KEYSTORE")?.let(::file)?.takeIf { it.exists() }
    signingConfigs {
        if (berkasKunci != null) create("rilis") {
            storeFile = berkasKunci
            storePassword = System.getenv("BIZGROW_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("BIZGROW_KEY_ALIAS")
            keyPassword = System.getenv("BIZGROW_KEY_PASSWORD")
        }
    }
    buildTypes {
        // Debug boleh HTTP biasa (server dev di emulator / IP LAN). Release wajib HTTPS supaya token
        // login tidak pernah terkirim tanpa enkripsi.
        debug {
            manifestPlaceholders["usesCleartextTraffic"] = "true"
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("rilis")
            manifestPlaceholders["usesCleartextTraffic"] = "false"
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.credentials:credentials:1.3.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.3.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
}
