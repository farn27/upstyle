package com.upstyle.bizgrow.android

import android.content.Context
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import com.upstyle.bizgrow.data.SessionRepository
import com.upstyle.bizgrow.ui.AppViewModel
import com.upstyle.bizgrow.ui.Screen
import com.russhwolf.settings.MapSettings
import com.russhwolf.settings.Settings
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.koin.core.context.stopKoin
import org.koin.dsl.module
import org.koin.java.KoinJavaComponent.getKoin
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowLooper
import java.util.concurrent.TimeUnit

/** Aplikasi asli (BizgrowApp + MainActivity): dibuka, keluar akun, lalu dibuka lagi. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = BizgrowApp::class)
class MainActivityTest {
    // androidx.startup tidak mengisi konteks pustaka Settings di Robolectric, jadi penyimpanannya diganti tiruan
    @Before fun mulai() {
        getKoin().loadModules(listOf(module { single<Settings> { MapSettings() } }))
        // Layar masuk punya animasi berulang; dimatikan supaya idle() tidak berputar selamanya
        val app = ApplicationProvider.getApplicationContext<Context>()
        android.provider.Settings.Global.putFloat(app.contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 0f)
    }
    @After fun selesai() = stopKoin()

    private fun ActivityScenario<MainActivity>.vm(): AppViewModel {
        var v: AppViewModel? = null
        onActivity { a -> v = MainActivity::class.java.getDeclaredMethod("getViewModel").apply { isAccessible = true }.invoke(a) as AppViewModel }
        return v!!
    }
    private fun hinggaBenar(apa: String, syarat: () -> Boolean) {
        val batas = System.currentTimeMillis() + 15_000
        while (System.currentTimeMillis() < batas) { ShadowLooper.idleMainLooper(16, TimeUnit.MILLISECONDS); if (syarat()) return; Thread.sleep(50) }
        throw AssertionError("Tidak tercapai: $apa")
    }
    private fun masuk() = getKoin().get<SessionRepository>().apply {
        setServerUrl("http://127.0.0.1:9"); saveSession("tok", "free", "a@contoh.id", "a", 1); setActiveUnit(7, "Kedai", "kedai")
    }

    @Test fun keluarAkun_viewModelLamaDiganti_danKembaliKeLayarMasuk() {
        val sesi = masuk()
        ActivityScenario.launch(MainActivity::class.java).use { s ->
            val lama = s.vm()
            assertTrue(lama.screen.value is Screen.Home)
            lama.akhiriSesi("Sesi Anda sudah berakhir. Silakan masuk lagi.")
            hinggaBenar("ViewModel baru") { s.vm() !== lama }
            val baru = s.vm()
            assertTrue(baru.screen.value is Screen.Login)
            assertNotNull("alasan keluar tetap tampil", baru.uiState.value.error)
            assertFalse(sesi.isLoggedIn())
        }
    }

    @Test fun ditutupLaluDibukaLagi_memakaiViewModelBaru() {
        masuk()
        val lama = ActivityScenario.launch(MainActivity::class.java).use { it.vm() }
        ActivityScenario.launch(MainActivity::class.java).use { s ->
            val baru = s.vm()
            assertNotSame("ViewModel yang sudah dibuang tidak dipakai lagi", lama, baru)
            assertEquals(7, baru.activeUnitId.value)
        }
    }
}
