package com.upstyle.bizgrow.data

import com.russhwolf.settings.Settings

/** Penyandi rahasia di perangkat (Android: kunci di Keystore). null = platform tidak menyediakannya. */
interface PenyandiRahasia {
    fun sandikan(teks: String): String?
    fun buka(sandi: String): String?
}

/**
 * Multiplatform session storage.
 * Android: SharedPreferences
 * iOS: NSUserDefaults
 */
class SessionRepository(private val settings: Settings) {

    companion object {
        private const val KEY_TOKEN = "token"
        private const val KEY_ROLE = "role"
        private const val KEY_EMAIL = "email"
        private const val KEY_USERNAME = "username"
        private const val KEY_USER_ID = "user_id"
        private const val KEY_UNIT_ID = "active_unit_id"
        private const val KEY_UNIT_NAME = "active_unit_name"
        private const val KEY_UNIT_SLUG = "active_unit_slug"
        private const val KEY_SERVER_URL = "server_url"
        private const val KEY_THEME = "theme_mode"
        /**
         * Alamat server bawaan sebelum pengguna mengubahnya di Pengaturan. Diisi aplikasi saat start dari konfigurasi build
         * (Android: properti Gradle `bizgrow.serverUrl` / env `BIZGROW_SERVER_URL`), bukan angka tetap di kode logika.
         */
        var serverBawaan: String = "https://bizgrows-ten.vercel.app"
        /** Diisi aplikasi saat start; token login disimpan dalam bentuk tersandi. */
        var penyandi: PenyandiRahasia? = null
        private const val AWALAN_SANDI = "sandi1:"
    }

    fun saveSession(token: String, role: String, email: String, username: String = "", userId: Int = 0) {
        simpanToken(token)
        settings.putString(KEY_ROLE, role)
        settings.putString(KEY_EMAIL, email)
        settings.putString(KEY_USERNAME, username)
        settings.putInt(KEY_USER_ID, userId)
    }

    private fun simpanToken(token: String) {
        tokenMemori = token
        settings.putString(KEY_TOKEN, penyandi?.sandikan(token)?.let { AWALAN_SANDI + it } ?: token)
    }
    private var tokenMemori: String? = null

    /** Keluar akun: hapus sesi beserta salinan data usaha di HP. Antrean yang belum terkirim tetap disimpan untuk pemiliknya. */
    fun clearSession() {
        tokenMemori = null
        listOf(KEY_TOKEN, KEY_ROLE, KEY_EMAIL, KEY_USERNAME, KEY_USER_ID, KEY_UNIT_ID, KEY_UNIT_NAME, KEY_UNIT_SLUG).forEach { settings.remove(it) }
        clearAllCache()
    }

    fun getToken(): String? {
        tokenMemori?.let { return it }
        val simpan = settings.getStringOrNull(KEY_TOKEN) ?: return null
        if (simpan.startsWith(AWALAN_SANDI)) return penyandi?.buka(simpan.removePrefix(AWALAN_SANDI))?.also { tokenMemori = it }
        // Token dari versi lama tersimpan polos: sandikan sekarang
        if (simpan.isNotEmpty() && penyandi != null) simpanToken(simpan) else tokenMemori = simpan
        return simpan
    }
    fun getRole(): String = settings.getString(KEY_ROLE, "user")
    fun getEmail(): String = settings.getString(KEY_EMAIL, "")
    fun getUsername(): String = settings.getString(KEY_USERNAME, "")
    fun getUserId(): Int = settings.getInt(KEY_USER_ID, 0)
    fun isLoggedIn(): Boolean = !getToken().isNullOrEmpty()

    fun setActiveUnit(id: Int, name: String, slug: String) {
        settings.putInt(KEY_UNIT_ID, id)
        settings.putString(KEY_UNIT_NAME, name)
        settings.putString(KEY_UNIT_SLUG, slug)
    }

    fun getActiveUnitId(): Int = settings.getInt(KEY_UNIT_ID, 0)
    fun getActiveUnitName(): String = settings.getString(KEY_UNIT_NAME, "")
    fun getActiveUnitSlug(): String = settings.getString(KEY_UNIT_SLUG, "")

    fun setServerUrl(url: String) = settings.putString(KEY_SERVER_URL, url.trimEnd('/'))
    fun getServerUrl(): String = settings.getString(KEY_SERVER_URL, serverBawaan)

    /** Riwayat sesi chat AI per pengguna (JSON). Tetap ada setelah aplikasi ditutup. */
    fun getAiSessions(userId: Int): String? = settings.getStringOrNull("ai_sessions_$userId")
    fun setAiSessions(userId: Int, json: String) = settings.putString("ai_sessions_$userId", json)
    fun isAiInstant(): Boolean = settings.getBoolean("ai_instant", false)
    fun setAiInstant(v: Boolean) = settings.putBoolean("ai_instant", v)

    /** Printer struk Bluetooth yang dipilih (alamat MAC + nama), tetap tersimpan walau logout. */
    fun getPrinterMac(): String = settings.getString("printer_mac", "")
    fun getPrinterNama(): String = settings.getString("printer_nama", "")
    fun setPrinter(mac: String, nama: String) { settings.putString("printer_mac", mac); settings.putString("printer_nama", nama) }
    fun lupakanPrinter() { settings.remove("printer_mac"); settings.remove("printer_nama") }

    /** Tema tampilan: "system" (ikut HP), "light", atau "dark". Tetap tersimpan walau logout. */
    fun getThemeMode(): String = settings.getString(KEY_THEME, "system")
    fun setThemeMode(mode: String) = settings.putString(KEY_THEME, mode)

    // â”€â”€â”€ Legacy Offline Caching (for backward compatibility) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    private val KEY_OFFLINE_PRODUCTS = "offline_products"
    private val KEY_OFFLINE_CUSTOMERS = "offline_customers"
    private val KEY_PENDING_TX = "pending_transactions"

    fun saveOfflineProducts(jsonString: String) = settings.putString(KEY_OFFLINE_PRODUCTS, jsonString)
    fun getOfflineProducts(): String? = settings.getStringOrNull(KEY_OFFLINE_PRODUCTS)

    fun saveOfflineCustomers(jsonString: String) = settings.putString(KEY_OFFLINE_CUSTOMERS, jsonString)
    fun getOfflineCustomers(): String? = settings.getStringOrNull(KEY_OFFLINE_CUSTOMERS)

    fun savePendingTransactions(jsonString: String) = settings.putString(KEY_PENDING_TX, jsonString)
    fun getPendingTransactions(): String? = settings.getStringOrNull(KEY_PENDING_TX)

    // â”€â”€â”€ Task 10: Generic Cache Storage (new cache system) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    fun saveToCache(key: String, value: String) = settings.putString("cache_$key", value)
    fun loadFromCache(key: String): String? = settings.getStringOrNull("cache_$key")
    fun clearCache(key: String) = settings.remove("cache_$key")

    // TTL helpers — used by CacheManager.putWithTtl / getIfFresh
    fun saveLongToCache(key: String, value: Long) = settings.putLong("cache_$key", value)
    fun loadLongFromCache(key: String): Long? = settings.getLongOrNull("cache_$key")
    fun clearLongFromCache(key: String) = settings.remove("cache_$key")
    
    /** Hapus semua salinan data ("cache_…") kecuali antrean offline yang belum terkirim. */
    fun clearAllCache() {
        settings.keys.filter { it.startsWith("cache_") && !it.startsWith("cache_sync_queue") }.forEach { settings.remove(it) }
        listOf(KEY_OFFLINE_PRODUCTS, KEY_OFFLINE_CUSTOMERS, KEY_PENDING_TX).forEach { settings.remove(it) }
    }
}
