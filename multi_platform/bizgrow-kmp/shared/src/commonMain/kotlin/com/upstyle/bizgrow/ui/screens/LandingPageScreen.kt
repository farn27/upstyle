package com.upstyle.bizgrow.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.upstyle.bizgrow.data.LandingPage
import com.upstyle.bizgrow.data.LandingPageTemplate
import com.upstyle.bizgrow.ui.AppViewModel
import com.upstyle.bizgrow.ui.design.*
import com.upstyle.bizgrow.ui.theme.BizgrowColors

/** Ubah teks bebas jadi alamat halaman yang sah: huruf kecil, angka, dan tanda hubung. */
internal fun jadiAlamat(teks: String): String = teks.lowercase().replace(Regex("[^a-z0-9]+"), "-").trimStart('-').take(80)

/**
 * Landing page di HP: buat dari template, atur judul/alamat, terbitkan, bagikan. Tata letaknya diubah di editor web,
 * jadi layar ini tidak pernah mengirim isi halaman saat menyimpan.
 */
@Composable
fun LandingPageScreen(viewModel: AppViewModel) {
    val state by viewModel.landingPageState.collectAsState(initial = viewModel.landingPageState.value)
    val unit by viewModel.activeUnit.collectAsState(initial = null)
    var ubah by remember { mutableStateOf<LandingPage?>(null) }
    var hapus by remember { mutableStateOf<LandingPage?>(null) }
    var pilihTemplate by remember { mutableStateOf(false) }
    var templateDipilih by remember { mutableStateOf<LandingPageTemplate?>(null) }
    val buka = LocalUriHandler.current
    val papanKlip = LocalClipboardManager.current
    val server = remember { viewModel.session.getServerUrl().trimEnd('/') }

    fun bukaTautan(url: String) { runCatching { buka.openUri(url) }.onFailure { viewModel.showError("Tidak ada aplikasi browser di HP ini") } }

    LaunchedEffect(Unit) {
        viewModel.loadLandingPages()
        viewModel.loadLandingPageTemplates()
    }

    BizScreen(
        "Landing Page", subtitle = "Halaman promosi untuk iklan & media sosial", onBack = { viewModel.navigateBack() },
        floatingActionButton = {
            ExtendedFloatingActionButton(onClick = { pilihTemplate = true }, icon = { Icon(Icons.Rounded.Add, null) }, text = { Text("Buat halaman") }, containerColor = MaterialTheme.colorScheme.primary, contentColor = MaterialTheme.colorScheme.onPrimary)
        }
    ) { padding ->
        Box(Modifier.padding(padding).fillMaxSize()) {
            val galat = state.error
            when {
                state.isLoading && state.pages.isEmpty() -> SkeletonList(rows = 4)
                galat != null && state.pages.isEmpty() -> EmptyView("Tidak bisa memuat halaman", galat, Icons.Rounded.CloudOff, "Coba lagi", { viewModel.loadLandingPages() })
                state.pages.isEmpty() -> EmptyView(
                    "Belum ada landing page", "Pilih satu template, lalu bagikan tautannya ke pelanggan.",
                    Icons.Rounded.Web, "Pilih template", { pilihTemplate = true }
                )
                else -> LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 96.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    itemsIndexed(state.pages, key = { _, p -> p.id }) { i, p ->
                        val tautan = "$server/w/lp/${p.pageSlug}"
                        KartuLanding(
                            p, state.templates.firstOrNull { it.key == p.template }?.name, Modifier.enterAnimation(i),
                            onTerbit = { viewModel.toggleLandingPageActive(p.id, !p.isActive) },
                            onDesain = { unit?.let { bukaTautan("$server/ecommerce/${it.slug}/landing-page/${p.id}/edit") } },
                            onLihat = { bukaTautan(tautan) },
                            onSalin = { papanKlip.setText(AnnotatedString(tautan)); viewModel.showSuccess("Tautan disalin") },
                            onUbah = { ubah = p }, onHapus = { hapus = p }
                        )
                    }
                }
            }
        }
    }

    if (pilihTemplate) PilihTemplateSheet(state.templates, { pilihTemplate = false }) { pilihTemplate = false; templateDipilih = it }

    templateDipilih?.let { t ->
        FormHalaman("Halaman baru", "Template: ${t.name}. Tersimpan sebagai draf sampai kamu terbitkan.", "Buat", "", "", { templateDipilih = null }) { judul, alamat ->
            viewModel.createLandingPage(LandingPage(unitId = 0, title = judul, pageSlug = alamat, template = t.key, isActive = false))
            templateDipilih = null
        }
    }
    ubah?.let { p ->
        FormHalaman("Judul & alamat", "Desain halaman tidak berubah.", "Simpan", p.title, p.pageSlug, { ubah = null }) { judul, alamat ->
            viewModel.updateLandingPage(p.copy(title = judul, pageSlug = alamat))
            ubah = null
        }
    }
    hapus?.let { p ->
        AlertDialog(
            onDismissRequest = { hapus = null },
            title = { Text("Hapus halaman ini?") },
            text = { Text("\"${p.title}\" beserta desainnya dihapus permanen. Tautan yang sudah dibagikan tidak bisa dibuka lagi.") },
            confirmButton = { TextButton(onClick = { viewModel.deleteLandingPage(p.id); hapus = null }) { Text("Hapus", color = BizgrowColors.Danger) } },
            dismissButton = { TextButton(onClick = { hapus = null }) { Text("Batal") } }
        )
    }
}

@Composable
private fun KartuLanding(
    p: LandingPage, namaTemplate: String?, modifier: Modifier,
    onTerbit: () -> Unit, onDesain: () -> Unit, onLihat: () -> Unit, onSalin: () -> Unit, onUbah: () -> Unit, onHapus: () -> Unit
) {
    var menu by remember { mutableStateOf(false) }
    BizSurface(modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(p.title, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text("/w/lp/${p.pageSlug}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Box {
                IconButton(onClick = { menu = true }) { Icon(Icons.Rounded.MoreVert, "Menu halaman") }
                DropdownMenu(menu, { menu = false }) {
                    DropdownMenuItem({ Text("Ubah judul & alamat") }, { menu = false; onUbah() }, leadingIcon = { Icon(Icons.Rounded.Edit, null) })
                    if (p.isActive) DropdownMenuItem({ Text("Buka halaman") }, { menu = false; onLihat() }, leadingIcon = { Icon(Icons.Rounded.OpenInBrowser, null) })
                    DropdownMenuItem({ Text("Hapus", color = BizgrowColors.Danger) }, { menu = false; onHapus() }, leadingIcon = { Icon(Icons.Rounded.DeleteOutline, null, tint = BizgrowColors.Danger) })
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            StatusChip(if (p.isActive) "Tayang" else "Draf", if (p.isActive) BizgrowColors.Success else MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.width(8.dp))
            Text(namaTemplate.orEmpty(), Modifier.weight(1f), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Switch(p.isActive, { onTerbit() })
        }
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            BizOutlineButton("Ubah desain", onDesain, Modifier.weight(1f), Icons.Rounded.Brush, height = 46.dp)
            BizOutlineButton("Salin tautan", onSalin, Modifier.weight(1f), Icons.Rounded.Link, height = 46.dp)
        }
    }
}

@Composable
private fun FormHalaman(judulForm: String, subjudul: String, labelSimpan: String, awalJudul: String, awalAlamat: String, onTutup: () -> Unit, onSimpan: (String, String) -> Unit) {
    var judul by remember { mutableStateOf(awalJudul) }
    var alamat by remember { mutableStateOf(awalAlamat) }
    var alamatDiketik by remember { mutableStateOf(awalAlamat.isNotEmpty()) }
    val bersih = alamat.trim('-')
    FormSheet(judulForm, subjudul = subjudul, onDismiss = onTutup, labelSimpan = labelSimpan, simpanAktif = judul.isNotBlank() && bersih.length >= 3, onSimpan = { onSimpan(judul.trim(), bersih) }) {
        BizTextField(judul, { judul = it; if (!alamatDiketik) alamat = jadiAlamat(it) }, "Judul halaman", placeholder = "Misal: Promo Akhir Tahun")
        BizTextField(alamat, { alamat = jadiAlamat(it); alamatDiketik = true }, "Alamat halaman", supportingText = "Tautannya: /w/lp/${bersih.ifEmpty { "alamat-halaman" }}")
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PilihTemplateSheet(templates: List<LandingPageTemplate>, onTutup: () -> Unit, onPilih: (LandingPageTemplate) -> Unit) {
    var cari by remember { mutableStateOf("") }
    var kategori by remember { mutableStateOf<String?>(null) }
    val daftarKategori = remember(templates) { templates.map { it.kategori }.filter { it.isNotBlank() }.distinct() }
    val tampil = remember(templates, cari, kategori) {
        val q = cari.trim().lowercase()
        templates.filter { (kategori == null || it.kategori == kategori) && (q.isEmpty() || q in it.name.lowercase() || q in it.description.lowercase() || q in it.kategori.lowercase()) }
    }
    ModalBottomSheet(onTutup, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = MaterialTheme.colorScheme.surface) {
        Column(Modifier.fillMaxHeight(0.88f)) {
            Text("Pilih template", Modifier.padding(horizontal = 20.dp), style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(12.dp))
            BizSearchField(cari, { cari = it }, "Cari dari ${templates.size} template", Modifier.padding(horizontal = 20.dp))
            if (daftarKategori.size > 1) LazyRow(contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item { FilterPill("Semua", kategori == null, { kategori = null }) }
                items(daftarKategori) { k -> FilterPill(k, kategori == k, { kategori = if (kategori == k) null else k }) }
            }
            if (tampil.isEmpty()) EmptyView(if (templates.isEmpty()) "Template belum termuat" else "Template tidak ditemukan", if (templates.isEmpty()) "Periksa internet lalu buka lagi." else "Coba kata lain.", Icons.Rounded.SearchOff)
            else LazyColumn(contentPadding = PaddingValues(start = 12.dp, end = 12.dp, bottom = 28.dp)) {
                items(tampil, key = { it.key }) { t -> ListRow(t.name, subtitle = t.description, icon = Icons.Rounded.Web, showChevron = true, onClick = { onPilih(t) }) }
            }
        }
    }
}
