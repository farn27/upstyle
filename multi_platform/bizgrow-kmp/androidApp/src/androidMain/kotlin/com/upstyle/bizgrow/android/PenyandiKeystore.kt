package com.upstyle.bizgrow.android

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.upstyle.bizgrow.data.PenyandiRahasia
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Menyandikan token login dengan AES-GCM. Kuncinya dibuat dan tinggal di Android Keystore, jadi berkas
 * SharedPreferences yang tersalin ke luar HP tidak bisa dibuka.
 */
class PenyandiKeystore : PenyandiRahasia {
    private fun kunci(): SecretKey {
        val ks = KeyStore.getInstance(PENYEDIA).apply { load(null) }
        (ks.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PENYEDIA).apply {
            init(
                KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build()
            )
        }.generateKey()
    }

    override fun sandikan(teks: String): String? = runCatching {
        val c = Cipher.getInstance(TRANSFORMASI).apply { init(Cipher.ENCRYPT_MODE, kunci()) }
        Base64.encodeToString(c.iv + c.doFinal(teks.toByteArray()), Base64.NO_WRAP)
    }.getOrNull()

    override fun buka(sandi: String): String? = runCatching {
        val b = Base64.decode(sandi, Base64.NO_WRAP)
        val c = Cipher.getInstance(TRANSFORMASI).apply { init(Cipher.DECRYPT_MODE, kunci(), GCMParameterSpec(128, b, 0, PANJANG_IV)) }
        String(c.doFinal(b, PANJANG_IV, b.size - PANJANG_IV))
    }.getOrNull()

    private companion object {
        const val PENYEDIA = "AndroidKeyStore"
        const val ALIAS = "bizgrow_sesi"
        const val TRANSFORMASI = "AES/GCM/NoPadding"
        const val PANJANG_IV = 12
    }
}
