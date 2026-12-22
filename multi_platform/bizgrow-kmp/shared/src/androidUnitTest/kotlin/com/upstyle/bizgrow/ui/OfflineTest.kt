package com.upstyle.bizgrow.ui

import com.russhwolf.settings.MapSettings
import com.sun.net.httpserver.HttpServer
import com.upstyle.bizgrow.data.PenyandiRahasia
import com.upstyle.bizgrow.data.SessionRepository
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowLooper
import java.net.InetSocketAddress
import java.util.concurrent.CopyOnWriteArrayList

/** Kasir offline, antrean, dan keluar akun, diuji lewat AppViewModel asli dengan server tiruan di dalam tes. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class OfflineTest {
    private class Permintaan(val metode: String, val jalur: String, val kunci: String?, val otorisasi: String?, val isi: String)

    private val masuk = CopyOnWriteArrayList<Permintaan>()
    private lateinit var server: HttpServer
    private var alamat = ""
    /** Cara server menjawab checkout: OK, PUTUS (sudah tercatat tapi balasan hilang), TOLAK (400), SIBUK (409 sedang diproses). */
    @Volatile private var mode = "OK"
    private val pengaturan = MapSettings()

    @Before fun mulai() {
        SessionRepository.penyandi = null
        server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
            executor = java.util.concurrent.Executors.newCachedThreadPool()
            createContext("/") { x ->
                val p = Permintaan(x.requestMethod, x.requestURI.path, x.requestHeaders.getFirst("Idempotency-Key"), x.requestHeaders.getFirst("Authorization"), x.requestBody.readBytes().decodeToString())
                masuk += p
                val checkout = p.metode == "POST" && p.jalur.endsWith("/api/app/pos")
                if (checkout && mode == "PUTUS") { x.close(); return@createContext }
                val (kode, badan) = when {
                    checkout && mode == "TOLAK" -> 400 to """{"success":false,"message":"Voucher sudah tidak berlaku"}"""
                    checkout && mode == "SIBUK" -> 409 to """{"success":false,"message":"Sedang diproses","code":"IDEMPOTENCY_IN_PROGRESS"}"""
                    checkout -> 200 to """{"success":true,"message":"ok"}"""
                    p.jalur.endsWith("/api/app/products") -> 200 to """{"success":true,"data":[{"id":"P1","nama":"Kopi","hargaBeli":4000,"hargaJual":10000,"stok":5,"unitId":7}]}"""
                    p.jalur.endsWith("/api/auth/logout") -> 200 to """{"success":true}"""
                    else -> 200 to """{"success":true,"data":null}"""
                }
                val b = badan.toByteArray()
                x.responseHeaders.add("Content-Type", "application/json")
                x.sendResponseHeaders(kode, b.size.toLong()); x.responseBody.use { it.write(b) }
            }
            start()
        }
        alamat = "http://127.0.0.1:${server.address.port}"
    }
    @After fun selesai() { server.stop(0); SessionRepository.penyandi = null }

    private fun hinggaBenar(apa: String, syarat: () -> Boolean) {
        val batas = System.currentTimeMillis() + 10_000
        while (System.currentTimeMillis() < batas) { ShadowLooper.idleMainLooper(); if (syarat()) return; Thread.sleep(20) }
        throw AssertionError("Tidak tercapai dalam 10 detik: $apa")
    }

    private fun sesi(userId: Int = 1) = SessionRepository(pengaturan).apply {
        setServerUrl(alamat); saveSession("tok$userId", "enterprise", "a@contoh.id", "a", userId); setActiveUnit(7, "Kedai", "kedai")
    }
    private fun vmSiap(s: SessionRepository = sesi()): AppViewModel {
        val vm = AppViewModel(s)
        vm.loadProducts(); hinggaBenar("produk termuat") { vm.products.value.isNotEmpty() }
        return vm
    }
    private fun checkoutTerkirim() = masuk.filter { it.metode == "POST" && it.jalur.endsWith("/api/app/pos") }
    private fun jual(vm: AppViewModel, qty: Int = 2): Boolean {
        var hasil: Boolean? = null
        repeat(qty) { vm.addToCart(vm.products.value.first()) }
        vm.checkout("CASH", AppViewModel.PosCheckoutOpsi()) { hasil = it }
        hinggaBenar("checkout selesai") { hasil != null }
        return hasil!!
    }

    @Test fun balasanHilang_dikirimUlangDenganNomorYangSama() {
        val vm = vmSiap(); mode = "PUTUS"
        assertTrue("kasir tetap selesai", jual(vm))
        assertEquals(1, vm.antreanOfflineCount.value)
        assertEquals("stok di layar berkurang", 3, vm.products.value.first().stok)
        assertTrue(vm.cart.value.isEmpty())
        val pertama = checkoutTerkirim().first().kunci
        mode = "OK"; vm.sinkronkanOffline(); hinggaBenar("antrean kosong") { vm.antreanOfflineCount.value == 0 }
        val kunci = checkoutTerkirim().map { it.kunci }.distinct()
        assertEquals("semua kiriman memakai satu nomor order", listOf(pertama), kunci)
        assertTrue(Regex("ORD-\\d{13}-[A-Z0-9]{5}").matches(pertama!!))
        assertTrue(checkoutTerkirim().all { pertama in it.isi })
    }

    @Test fun serverMati_aplikasiDibukaUlang_produkDanAntreanTetapAda() {
        val vm = vmSiap(); server.stop(0)
        assertTrue(jual(vm))
        val baru = AppViewModel(SessionRepository(pengaturan))
        assertEquals(1, baru.antreanOfflineCount.value)
        baru.loadProducts(); hinggaBenar("produk dari simpanan") { baru.products.value.isNotEmpty() }
        assertEquals(3, baru.products.value.first().stok)
        assertFalse(baru.online.value)
    }

    @Test fun ditolakServer_tidakMenyumbatDanBisaDikirimLagi() {
        val vm = vmSiap(); mode = "PUTUS"; jual(vm)
        mode = "SIBUK"; vm.sinkronkanOffline(); val n = checkoutTerkirim().size
        hinggaBenar("dicoba lagi") { checkoutTerkirim().size > n - 1 }; Thread.sleep(200); ShadowLooper.idleMainLooper()
        assertEquals("409 sedang diproses tetap menunggu", 1, vm.antreanOfflineCount.value)
        mode = "TOLAK"; hinggaBenar("pindah ke daftar ditolak") { vm.sinkronkanOffline(); vm.daftarAntreanGagal().size == 1 }
        assertEquals("Voucher sudah tidak berlaku", vm.daftarAntreanGagal().first().lastError)
        mode = "OK"; vm.cobaLagiAntreanGagal(vm.daftarAntreanGagal().first().id)
        hinggaBenar("terkirim setelah dicoba lagi") { vm.antreanOfflineCount.value == 0 && vm.daftarAntreanGagal().isEmpty() }
    }

    @Test fun checkoutDitolakLangsung_keranjangTidakHilang() {
        val vm = vmSiap(); mode = "TOLAK"
        assertFalse(jual(vm))
        assertEquals(1, vm.cart.value.size); assertEquals(0, vm.antreanOfflineCount.value)
    }

    @Test fun keluarAkun_tokenDicabut_dataAkunLamaTidakTersisa() {
        val vm = vmSiap(); mode = "PUTUS"; jual(vm)
        assertNotNull(pengaturan.keys.firstOrNull { "products_7" in it })
        vm.logout(); hinggaBenar("kembali ke layar masuk") { vm.screen.value is Screen.Login }
        assertEquals("Bearer tok1", masuk.first { it.jalur.endsWith("/api/auth/logout") }.otorisasi)
        assertTrue(vm.units.value.isEmpty() && vm.products.value.isEmpty() && vm.activeUnitId.value == 0)
        assertNull(pengaturan.keys.firstOrNull { "products_7" in it }); assertNull(SessionRepository(pengaturan).getToken())

        // akun lain masuk di HP yang sama: antrean akun pertama tidak terlihat dan tidak terkirim
        mode = "OK"; val sebelum = checkoutTerkirim().size
        val b = AppViewModel(sesi(2)); b.sinkronkanOffline(); Thread.sleep(400); ShadowLooper.idleMainLooper()
        assertEquals(0, b.antreanOfflineCount.value); assertEquals(sebelum, checkoutTerkirim().size)
        // pemiliknya masuk lagi: penjualannya terkirim
        val a = AppViewModel(sesi(1)); hinggaBenar("antrean pemilik terkirim") { a.antreanOfflineCount.value == 0 && checkoutTerkirim().size == sebelum + 1 }
        assertEquals("Bearer tok1", checkoutTerkirim().last().otorisasi)
    }

    @Test fun pesananDitunda_bertahanSetelahAplikasiDitutup() {
        val vm = vmSiap(); vm.addToCart(vm.products.value.first().copy(varianId = "9", varianNama = "Besar")); vm.tundaPesanan("Meja 5")
        val baru = AppViewModel(SessionRepository(pengaturan))
        val p = baru.pesananDitunda.value.single()
        assertEquals("Meja 5", p.label); assertEquals("9", p.isi.keys.single().varianId)
        baru.lanjutkanPesanan(p.id); assertEquals(1, baru.cart.value.size)
        assertTrue(AppViewModel(SessionRepository(pengaturan)).pesananDitunda.value.isEmpty())
    }

    @Test fun tokenDisandikan_danTokenLamaDipindahkan() {
        pengaturan.putString("token", "rahasia-lama")
        SessionRepository.penyandi = object : PenyandiRahasia {
            override fun sandikan(teks: String) = teks.reversed()
            override fun buka(sandi: String) = sandi.reversed()
        }
        assertEquals("rahasia-lama", SessionRepository(pengaturan).getToken())
        assertFalse("rahasia-lama" in pengaturan.getString("token", ""))
        assertEquals("rahasia-lama", SessionRepository(pengaturan).getToken())
    }

    @Test fun alamatLandingPageSelaluSah() {
        assertEquals("promo-akhir-tahun-50", jadiAlamatUji("Promo Akhir Tahun 50%!").trim('-'))
        assertEquals("kopi", jadiAlamatUji("  Kopi"))
    }
    private fun jadiAlamatUji(t: String) = com.upstyle.bizgrow.ui.screens.jadiAlamat(t)
}
