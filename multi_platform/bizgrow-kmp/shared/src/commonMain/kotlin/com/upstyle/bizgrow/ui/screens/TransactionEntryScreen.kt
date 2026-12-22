package com.upstyle.bizgrow.ui.screens

import com.upstyle.bizgrow.ui.theme.diTema
import com.upstyle.bizgrow.ui.design.rupiah

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.upstyle.bizgrow.ui.theme.BizgrowColors
import androidx.compose.runtime.collectAsState
import com.upstyle.bizgrow.data.ChartOfAccount
import com.upstyle.bizgrow.data.Product
import com.upstyle.bizgrow.ui.AppViewModel
import com.upstyle.bizgrow.ui.Screen
import com.upstyle.bizgrow.ui.design.BizTextField
import com.upstyle.bizgrow.ui.design.FormSheet
import com.upstyle.bizgrow.ui.design.ListRow
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.AddCircleOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Tag
import kotlinx.coroutines.launch

/**
 * Layar entri transaksi lengkap dengan:
 * - NLP AI input (prosesAI) yang mengisi form otomatis
 * - Dropdown COA berdasarkan tipe Masuk/Keluar
 * - Dropdown akun kas dari COA tipe ASET_LANCAR
 * - AI Kategori suggestion chip dengan debounce
 * - Validasi form sebelum simpan
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TransactionEntryScreen(viewModel: AppViewModel) {
    // ─── Observe ViewModel state ──────────────────────────────────────────────
    val products by viewModel.products.collectAsState()
    val chartOfAccounts by viewModel.chartOfAccounts.collectAsState()
    val kasAccounts by viewModel.kasAccounts.collectAsState()
    val hasCoa by viewModel.hasCoa.collectAsState()
    val isAiEntryLoading by viewModel.isAiEntryLoading.collectAsState()
    val aiEntryResult by viewModel.aiEntryResult.collectAsState()
    val aiKategoriSuggestion by viewModel.aiKategoriSuggestion.collectAsState()
    val uiState by viewModel.uiState.collectAsState()

    // ─── Local form state ─────────────────────────────────────────────────────
    var nlpText by remember { mutableStateOf("") }
    var tipeTrx by remember { mutableStateOf("Masuk") }  // "Masuk" | "Keluar"
    var selectedCoa by remember { mutableStateOf<ChartOfAccount?>(null) }
    var selectedKasCoa by remember { mutableStateOf<ChartOfAccount?>(null) }
    var selectedProduct by remember { mutableStateOf<Product?>(null) }
    var qty by remember { mutableStateOf("1") }
    var nominal by remember { mutableStateOf("") }
    var keterangan by remember { mutableStateOf("") }
    var selectedAbcId by remember { mutableStateOf<Int?>(null) }

    // Progressive disclosure — secondary fields hidden by default
    var showAdvanced by remember { mutableStateOf(false) }

    // Dropdown expand states
    var showTipeMenu by remember { mutableStateOf(false) }
    var showCoaMenu by remember { mutableStateOf(false) }
    var showKasMenu by remember { mutableStateOf(false) }
    var showProductMenu by remember { mutableStateOf(false) }
    var tambahKas by remember { mutableStateOf(false) }
    var membuatCoa by remember { mutableStateOf(false) }
    val unitAktif by viewModel.activeUnit.collectAsState(initial = viewModel.activeUnit.value)

    val snackbarHostState = remember { SnackbarHostState() }
    val coroutineScope = rememberCoroutineScope()

    // ─── COA filtered berdasarkan tipe transaksi ──────────────────────────────
    val filteredCoa = remember(chartOfAccounts, tipeTrx) {
        chartOfAccounts.filter { coa ->
            if (tipeTrx == "Masuk") {
                coa.tipeAkun.equals("PENDAPATAN", ignoreCase = true) ||
                coa.tipeAkun.equals("PENDAPATAN_LAINNYA", ignoreCase = true)
            } else {
                coa.tipeAkun.equals("BEBAN_OPERASIONAL", ignoreCase = true) ||
                coa.tipeAkun.equals("BEBAN_LAINNYA", ignoreCase = true) ||
                coa.tipeAkun.equals("HPP", ignoreCase = true)
            }
        }
    }

    // ─── Auto-fill form dari AI entry result ──────────────────────────────────
    LaunchedEffect(aiEntryResult) {
        val result = aiEntryResult ?: return@LaunchedEffect
        tipeTrx = if (result.kategori.equals("Masuk", ignoreCase = true)) "Masuk" else "Keluar"
        nominal = if (result.nominal > 0) result.nominal.toLong().toString() else ""
        keterangan = result.catatan.ifBlank { keterangan }
        qty = result.qty.toString()

        // Cari dan set produk jika ada
        if (!result.productId.isNullOrBlank()) {
            selectedProduct = products.find { it.id == result.productId }
            // Auto-expand advanced section so the user can see AI-filled product/keterangan
            showAdvanced = true
        }
        if (result.catatan.isNotBlank()) {
            showAdvanced = true
        }

        // Set COA — cari dari chartOfAccounts
        result.coaId?.let { coaId ->
            selectedCoa = chartOfAccounts.find { it.id == coaId }
        }
        result.kasCoaId?.let { kasId ->
            selectedKasCoa = kasAccounts.find { it.id == kasId }
                ?: chartOfAccounts.find { it.id == kasId }
        }

        // Default kas account jika AI tidak berhasil identify
        if (selectedKasCoa == null && kasAccounts.isNotEmpty()) {
            selectedKasCoa = kasAccounts.first()
        }

        coroutineScope.launch {
            snackbarHostState.showSnackbar("AI Sinkron! Form sudah diisi otomatis.")
        }
        viewModel.clearAiEntryResult()
    }

    // ─── Hitung nominal otomatis saat produk/qty berubah ─────────────────────
    LaunchedEffect(selectedProduct, qty, tipeTrx) {
        val p = selectedProduct ?: return@LaunchedEffect
        val q = qty.toIntOrNull() ?: 1
        val harga = if (tipeTrx == "Masuk") p.hargaJual else p.hargaBeli
        nominal = (harga * q).toLong().toString()
    }

    // ─── Reset form saat tipe berubah ─────────────────────────────────────────
    fun resetFormForTipe() {
        selectedCoa = null
        selectedProduct = null
        nominal = ""
        qty = "1"
        keterangan = ""
        selectedAbcId = null
    }

    // ─── Load data saat screen pertama kali muncul ───────────────────────────
    LaunchedEffect(Unit) {
        viewModel.loadProducts()
        viewModel.loadChartOfAccounts()
    }
    // Akun kas langsung terpilih begitu daftar akun termuat (dulu hanya setelah memakai AI, jadi form
    // manual selalu memaksa pengguna memilih "Kas Tunai" dulu).
    LaunchedEffect(kasAccounts) {
        if (selectedKasCoa == null && kasAccounts.isNotEmpty()) {
            selectedKasCoa = kasAccounts.firstOrNull { it.namaAkun.contains("tunai", true) || it.namaAkun.equals("kas", true) } ?: kasAccounts.first()
        }
    }

    // ─── Validasi submit ──────────────────────────────────────────────────────
    val nominalDouble = nominal.toDoubleOrNull() ?: 0.0
    val qtyAngka = qty.toIntOrNull() ?: 1
    // Penjualan produk tidak boleh melebihi stok (server menolak juga)
    val stokKurang = tipeTrx.equals("MASUK", true) && selectedProduct != null && qtyAngka > selectedProduct!!.stok
    val canSubmit = selectedCoa != null && selectedKasCoa != null && nominalDouble > 0 && !stokKurang && qtyAngka > 0 && !uiState.isLoading

    // ─── UI ───────────────────────────────────────────────────────────────────
    if (tambahKas) {
        TambahKasSheet(chartOfAccounts, { tambahKas = false }) { kode, nama ->
            val err = viewModel.simpanCoaBaru(kode, nama, "ASET_LANCAR", "DEBIT", null)
            if (err == null) {
                // pilih akun yang baru dibuat setelah daftar COA dimuat ulang
                kotlinx.coroutines.delay(600)
                viewModel.kasAccounts.value.firstOrNull { it.namaAkun == nama }?.let { selectedKasCoa = it }
            }
            err
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Entri Transaksi", fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = { viewModel.navigateBack() }) {
                        Icon(Icons.Default.ArrowBack, "Kembali")
                    }
                }
            )
        },
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { paddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {

            // ─── NLP AI Input Card ────────────────────────────────────────────
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Default.AutoAwesome, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                        Text("Entri dengan AI", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall)
                    }
                    OutlinedTextField(
                        value = nlpText,
                        onValueChange = { nlpText = it },
                        placeholder = { Text("Ketik transaksi... (contoh: jual kopi 3 cup)", style = MaterialTheme.typography.bodySmall) },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        enabled = !isAiEntryLoading,
                        maxLines = 3
                    )
                    Button(
                        onClick = { viewModel.prosesAI(nlpText) },
                        modifier = Modifier.fillMaxWidth(),
                        enabled = nlpText.length >= 5 && !isAiEntryLoading,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        if (isAiEntryLoading) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(16.dp),
                                color = MaterialTheme.colorScheme.onPrimary,
                                strokeWidth = 2.dp
                            )
                            Spacer(Modifier.width(8.dp))
                            Text("Memproses AI...")
                        } else {
                            Icon(Icons.Default.AutoAwesome, null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Proses AI")
                        }
                    }
                }
            }

            // ─── AI Kategori Suggestion Chip ──────────────────────────────────
            aiKategoriSuggestion?.let { suggestion ->
                if (suggestion.confidence >= 60) {
                    // Lookup nama kategori (tampilkan abc_id jika nama tidak tersedia)
                    val chipLabel = "Kategori disarankan (${suggestion.confidence}%)"
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        SuggestionChip(
                            onClick = { selectedAbcId = suggestion.abc_id },
                            label = { Text(chipLabel, fontSize = 12.sp) },
                            icon = { Icon(Icons.Default.Lightbulb, null, modifier = Modifier.size(14.dp)) }
                        )
                        Text(
                            suggestion.reason,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            // ─── No COA Warning ───────────────────────────────────────────────
            if (!hasCoa) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = BizgrowColors.WarningLight),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp).fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("COA belum di-setup", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = BizgrowColors.WarningDark.diTema())
                            Text("Chart of Accounts diperlukan untuk entri transaksi double-entry.", style = MaterialTheme.typography.bodySmall, color = BizgrowColors.WarningDark.diTema())
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            TextButton(
                                enabled = !membuatCoa,
                                onClick = {
                                    membuatCoa = true
                                    coroutineScope.launch {
                                        val t = (unitAktif?.type ?: "").uppercase()
                                        val jenis = when {
                                            "COFFEE" in t || "CAFE" in t -> "CAFE"
                                            t.startsWith("FNB") -> "RESTORAN"
                                            t == "RETAIL_MINIMARKET" -> "MINIMARKET"
                                            else -> "LAINNYA"
                                        }
                                        viewModel.buatCoaTemplate(jenis)?.let { snackbarHostState.showSnackbar(it) }
                                        membuatCoa = false
                                    }
                                }
                            ) { Text(if (membuatCoa) "Membuat…" else "Buat COA standar") }
                            TextButton(onClick = { viewModel.navigate(Screen.Coa) }) { Text("Kelola COA") }
                        }
                    }
                }
            }

            // ─── Form Fields ──────────────────────────────────────────────────
            Card(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Detail Transaksi", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall)

                    // Tipe Masuk/Keluar
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Masuk", "Keluar").forEach { tipe ->
                            val isSel = tipeTrx == tipe
                            val color = if (tipe == "Masuk") Color(0xFF22C55E) else Color(0xFFEF4444)
                            FilterChip(
                                selected = isSel,
                                onClick = {
                                    tipeTrx = tipe
                                    resetFormForTipe()
                                },
                                label = { Text(tipe, fontWeight = if (isSel) FontWeight.Bold else FontWeight.Normal) },
                                modifier = Modifier.weight(1f),
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = color.copy(alpha = 0.15f),
                                    selectedLabelColor = color
                                )
                            )
                        }
                    }

                    // COA Dropdown
                    ExposedDropdownMenuBox(
                        expanded = showCoaMenu,
                        onExpandedChange = { if (hasCoa) showCoaMenu = it }
                    ) {
                        OutlinedTextField(
                            value = selectedCoa?.let { "${it.kodeAkun} - ${it.namaAkun}" } ?: "",
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Akun COA *") },
                            placeholder = { Text(if (!hasCoa) "Setup COA dulu" else "Pilih akun...") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = showCoaMenu) },
                            modifier = Modifier.fillMaxWidth().menuAnchor(),
                            shape = RoundedCornerShape(12.dp),
                            enabled = hasCoa
                        )
                        ExposedDropdownMenu(expanded = showCoaMenu, onDismissRequest = { showCoaMenu = false }) {
                            filteredCoa.forEach { coa ->
                                DropdownMenuItem(
                                    text = { Text("${coa.kodeAkun} - ${coa.namaAkun}", fontSize = 14.sp) },
                                    onClick = { selectedCoa = coa; showCoaMenu = false }
                                )
                            }
                            if (filteredCoa.isEmpty()) {
                                DropdownMenuItem(
                                    text = { Text("Tidak ada akun untuk tipe $tipeTrx", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp) },
                                    onClick = { showCoaMenu = false }
                                )
                            }
                        }
                    }

                    // Akun Kas/Bank Dropdown
                    ExposedDropdownMenuBox(
                        expanded = showKasMenu,
                        onExpandedChange = { if (hasCoa) showKasMenu = it }
                    ) {
                        OutlinedTextField(
                            value = selectedKasCoa?.namaAkun ?: "",
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Akun Kas/Bank *") },
                            placeholder = { Text("Pilih metode bayar...") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = showKasMenu) },
                            modifier = Modifier.fillMaxWidth().menuAnchor(),
                            shape = RoundedCornerShape(12.dp),
                            enabled = hasCoa
                        )
                        ExposedDropdownMenu(expanded = showKasMenu, onDismissRequest = { showKasMenu = false }) {
                            kasAccounts.forEach { kas ->
                                DropdownMenuItem(
                                    text = { Text(kas.namaAkun, fontSize = 14.sp) },
                                    onClick = { selectedKasCoa = kas; showKasMenu = false }
                                )
                            }
                            DropdownMenuItem(
                                text = { Text("Tambah akun kas / bank…", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = BizgrowColors.PrimaryTeks) },
                                leadingIcon = { Icon(Icons.Rounded.AddCircleOutline, null, tint = BizgrowColors.PrimaryTeks) },
                                onClick = { showKasMenu = false; tambahKas = true }
                            )
                        }
                    }

                    // Nominal — primary required field, always visible
                    OutlinedTextField(
                        value = nominal,
                        onValueChange = { nominal = it.filter(Char::isDigit) },
                        label = { Text("Nominal (Rp) *") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        visualTransformation = com.upstyle.bizgrow.ui.design.RupiahVisualTransformation, // tampil Rp 1.500.000
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true,
                        leadingIcon = { Text("Rp", modifier = Modifier.padding(start = 12.dp), style = MaterialTheme.typography.bodyMedium) },
                        isError = nominalDouble <= 0 && nominal.isNotBlank()
                    )

                    // ─── Opsi Lanjutan toggle ─────────────────────────────────
                    TextButton(
                        onClick = { showAdvanced = !showAdvanced },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = if (showAdvanced) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = if (showAdvanced) "Sembunyikan opsi lanjutan" else "Opsi lanjutan (produk, qty, keterangan)",
                            fontSize = 13.sp
                        )
                    }

                    // ─── Advanced fields: Produk, Qty, Keterangan ─────────────
                    AnimatedVisibility(
                        visible = showAdvanced,
                        enter = expandVertically(),
                        exit = shrinkVertically()
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            // Produk (opsional)
                            ExposedDropdownMenuBox(
                                expanded = showProductMenu,
                                onExpandedChange = { if (products.isNotEmpty()) showProductMenu = it }
                            ) {
                                OutlinedTextField(
                                    value = selectedProduct?.nama ?: "",
                                    onValueChange = {},
                                    readOnly = true,
                                    label = { Text("Produk (opsional)") },
                                    placeholder = { Text("Pilih produk...") },
                                    trailingIcon = {
                                        Row {
                                            if (selectedProduct != null) {
                                                IconButton(
                                                    onClick = { selectedProduct = null; nominal = "" },
                                                    modifier = Modifier.size(24.dp)
                                                ) {
                                                    Icon(Icons.Default.Close, null, modifier = Modifier.size(16.dp))
                                                }
                                            }
                                            ExposedDropdownMenuDefaults.TrailingIcon(expanded = showProductMenu)
                                        }
                                    },
                                    modifier = Modifier.fillMaxWidth().menuAnchor(),
                                    shape = RoundedCornerShape(12.dp)
                                )
                                ExposedDropdownMenu(
                                    expanded = showProductMenu,
                                    onDismissRequest = { showProductMenu = false }
                                ) {
                                    products.take(50).forEach { p ->
                                        DropdownMenuItem(
                                            text = { Text("${p.nama} — ${(p.hargaJual).toDouble().rupiah()}", fontSize = 13.sp) },
                                            onClick = { selectedProduct = p; showProductMenu = false }
                                        )
                                    }
                                }
                            }

                            // Qty
                            OutlinedTextField(
                                value = qty,
                                onValueChange = { qty = it },
                                label = { Text("Qty") },
                                isError = stokKurang,
                                supportingText = if (stokKurang) ({ Text("Stok tidak cukup — tersedia ${selectedProduct?.stok}") }) else selectedProduct?.let { p -> ({ Text("Stok tersedia ${p.stok}") }) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                singleLine = true
                            )

                            // Keterangan — trigger AI Kategori debounce
                            OutlinedTextField(
                                value = keterangan,
                                onValueChange = {
                                    keterangan = it
                                    viewModel.onKeteranganChanged(it)
                                },
                                label = { Text("Keterangan") },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                singleLine = true,
                                placeholder = { Text("Contoh: Penjualan ayam geprek...") }
                            )
                        }
                    }
                }
            }

            // ─── Tombol Simpan ────────────────────────────────────────────────
            Button(
                onClick = {
                    val coa = selectedCoa ?: return@Button
                    val kas = selectedKasCoa ?: return@Button
                    viewModel.createTransactionWithCoa(
                        kategoriTrx = tipeTrx,
                        nominal = nominalDouble,
                        keterangan = keterangan.ifBlank { nlpText },
                        coaId = coa.id,
                        kasCoaId = kas.id,
                        productId = selectedProduct?.id,
                        qty = qty.toIntOrNull() ?: 1,
                        abcCategoryId = selectedAbcId
                    )
                },
                modifier = Modifier.fillMaxWidth().height(52.dp),
                shape = RoundedCornerShape(16.dp),
                enabled = canSubmit
            ) {
                if (uiState.isLoading) {
                    CircularProgressIndicator(modifier = Modifier.size(20.dp), color = MaterialTheme.colorScheme.onPrimary, strokeWidth = 2.dp)
                    Spacer(Modifier.width(8.dp))
                    Text("Menyimpan...")
                } else {
                    Icon(Icons.Default.Save, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Simpan Transaksi", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                }
            }

            // Info validasi
            if (!canSubmit && !uiState.isLoading) {
                val missingFields = buildList {
                    if (selectedCoa == null) add("akun (COA)")
                    if (selectedKasCoa == null) add("akun kas/bank")
                    if (nominalDouble <= 0) add("nominal > 0")
                    if (stokKurang) add("qty sesuai stok")
                }
                if (missingFields.isNotEmpty()) {
                    Text(
                        "Lengkapi dulu: ${missingFields.joinToString(", ")}",
                        style = MaterialTheme.typography.bodySmall,
                        // merah hanya bila memang ada yang salah (stok kurang); sekadar belum diisi cukup abu-abu
                        color = if (stokKurang) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            Spacer(Modifier.height(24.dp))
        }
    }
}

/** Preset akun kas/bank (sama dengan halaman entri web). */
private val presetKas = listOf(
    "Kas Tunai" to "Uang cash di tangan",
    "Bank BCA" to "Rekening / transfer BCA",
    "Bank Mandiri" to "Rekening / transfer Mandiri",
    "Bank BNI" to "Rekening / transfer BNI",
    "Bank BRI" to "Rekening / transfer BRI",
    "QRIS / Dompet Digital" to "GoPay, OVO, Dana, ShopeePay",
)

/** Kode berikutnya yang belum dipakai di kelompok kas & bank (1-1xxxx). */
private fun kodeKasBerikutnya(akun: List<ChartOfAccount>): String {
    val terpakai = akun.mapNotNull { it.kodeAkun.removePrefix("1-").toIntOrNull() }.filter { it in 10000..19999 }
    return "1-" + ((terpakai.maxOrNull() ?: 10000) + 1)
}

@Composable
private fun TambahKasSheet(akun: List<ChartOfAccount>, onDismiss: () -> Unit, onSimpan: suspend (kode: String, nama: String) -> String?) {
    var nama by remember { mutableStateOf("") }
    var kode by remember { mutableStateOf(kodeKasBerikutnya(akun)) }
    var galat by remember { mutableStateOf<String?>(null) }
    var proses by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    FormSheet(
        judul = "Tambah akun kas / bank",
        subjudul = "Muncul sebagai pilihan metode bayar di semua transaksi",
        onDismiss = onDismiss,
        simpanAktif = nama.trim().length >= 2 && kode.isNotBlank() && !proses,
        labelSimpan = if (proses) "Menyimpan…" else "Simpan",
        onSimpan = {
            proses = true; galat = null
            scope.launch {
                val err = onSimpan(kode.trim(), nama.trim())
                proses = false
                if (err == null) onDismiss() else galat = err
            }
        }
    ) {
        Text("Rekomendasi", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        presetKas.forEach { (n, d) ->
            val sudah = akun.any { it.namaAkun.equals(n, true) }
            ListRow(n, subtitle = if (sudah) "Sudah ada" else d, icon = Icons.Rounded.AccountBalanceWallet, onClick = if (sudah) null else ({ nama = n }))
        }
        BizTextField(nama, { nama = it }, "Nama akun *", leadingIcon = Icons.Rounded.Edit, placeholder = "mis. Bank Jago")
        BizTextField(kode, { kode = it }, "Kode akun *", leadingIcon = Icons.Rounded.Tag, supportingText = "Otomatis berikutnya yang belum dipakai")
        galat?.let { Text(it, color = BizgrowColors.Danger, style = MaterialTheme.typography.bodySmall) }
    }
}
