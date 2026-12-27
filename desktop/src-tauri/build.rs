/// Setiap perintah didaftarkan di sini supaya punya izin sendiri (`allow-<nama>`). Tanpa daftar ini, Tauri
/// menolak semua perintah yang dipanggil dari halaman server.
const PERINTAH: &[&str] = &[
    "server_url",
    "app_version",
    "open_external",
    "show_notification",
    "printer_daftar",
    "printer_baca",
    "printer_simpan",
    "cetak_struk",
    "cetak_uji",
    "buka_laci",
    "antrean_simpan",
    "antrean_daftar",
    "antrean_tandai",
    "antrean_selesai",
    "katalog_simpan",
    "katalog_baca",
];

fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(PERINTAH)))
        .expect("konfigurasi Tauri tidak valid");
}
