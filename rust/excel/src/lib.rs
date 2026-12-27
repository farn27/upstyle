//! Penulis Excel: satu lembar kerja dari JSON. Tata letak dan gaya ditentukan pemanggil
//! (web/src/lib/server/excelExport.js); di sini hanya menulis filenya, karena bagian itulah yang berat.

use rust_xlsxwriter::{Color, Format, FormatAlign, FormatBorder, Workbook, XlsxError};
use serde::Deserialize;
use wasm_bindgen::prelude::*;

#[derive(Deserialize)]
struct Lembar {
    nama: String,
    #[serde(default)]
    pembuat: String,
    #[serde(default)]
    lebar: Vec<f64>,
    #[serde(default)]
    gaya: Vec<Gaya>,
    /// [baris, kolom awal, kolom akhir]
    #[serde(default)]
    gabung: Vec<(u32, u16, u16)>,
    baris: Vec<Vec<Sel>>,
}

#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
struct Gaya {
    tebal: bool,
    tengah: bool,
    ukuran: Option<f64>,
    warna: Option<String>,
    latar: Option<String>,
    format: Option<String>,
    /// [jenis ("thin" / "hair"), warna]
    garis_bawah: Option<(String, String)>,
}

/// null, teks, angka, atau [nomor gaya, nilai].
#[derive(Deserialize)]
#[serde(untagged)]
enum Sel {
    Kosong,
    Angka(f64),
    Teks(String),
    Bergaya(usize, Nilai),
}

#[derive(Deserialize)]
#[serde(untagged)]
enum Nilai {
    Kosong,
    Angka(f64),
    Teks(String),
}

fn warna(teks: &str) -> Color {
    u32::from_str_radix(teks, 16).map(Color::RGB).unwrap_or(Color::Default)
}

fn format(g: &Gaya) -> Format {
    let mut f = Format::new();
    if g.tebal {
        f = f.set_bold();
    }
    if g.tengah {
        f = f.set_align(FormatAlign::Center).set_align(FormatAlign::VerticalCenter);
    }
    if let Some(u) = g.ukuran {
        f = f.set_font_size(u);
    }
    if let Some(w) = &g.warna {
        f = f.set_font_color(warna(w));
    }
    if let Some(w) = &g.latar {
        f = f.set_background_color(warna(w));
    }
    if let Some(n) = &g.format {
        f = f.set_num_format(n);
    }
    if let Some((jenis, w)) = &g.garis_bawah {
        let b = if jenis == "hair" { FormatBorder::Hair } else { FormatBorder::Thin };
        f = f.set_border_bottom(b).set_border_bottom_color(warna(w));
    }
    f
}

/// Excel menolak teks lebih dari 32.767 huruf; dipotong supaya satu catatan panjang tidak menggagalkan ekspor.
fn potong(t: &str) -> &str {
    t.char_indices().nth(32_767).map_or(t, |(i, _)| &t[..i])
}

fn tulis(l: &Lembar) -> Result<Vec<u8>, XlsxError> {
    let mut buku = Workbook::new();
    if !l.pembuat.is_empty() {
        buku.set_properties(&rust_xlsxwriter::DocProperties::new().set_author(&l.pembuat));
    }
    let polos = Format::new();
    let gaya: Vec<Format> = l.gaya.iter().map(format).collect();
    let ws = buku.add_worksheet();
    ws.set_name(&l.nama)?;
    for (i, w) in l.lebar.iter().enumerate() {
        ws.set_column_width(i as u16, *w)?;
    }
    for (b, k1, k2) in &l.gabung {
        ws.merge_range(*b, *k1, *b, *k2, "", &polos)?; // isi dan gayanya ditulis di bawah
    }
    for (b, sel) in l.baris.iter().enumerate() {
        let b = b as u32;
        for (k, s) in sel.iter().enumerate() {
            let k = k as u16;
            match s {
                Sel::Kosong => {}
                Sel::Angka(n) => drop(ws.write(b, k, *n)?),
                Sel::Teks(t) => drop(ws.write(b, k, potong(t))?),
                Sel::Bergaya(g, n) => {
                    let f = gaya.get(*g).unwrap_or(&polos);
                    match n {
                        Nilai::Kosong => drop(ws.write_blank(b, k, f)?),
                        Nilai::Angka(n) => drop(ws.write_with_format(b, k, *n, f)?),
                        Nilai::Teks(t) => drop(ws.write_with_format(b, k, potong(t), f)?),
                    }
                }
            }
        }
    }
    buku.save_to_buffer()
}

#[wasm_bindgen]
pub fn buat_excel(json: &str) -> Result<Vec<u8>, String> {
    let l: Lembar = serde_json::from_str(json).map_err(|e| format!("Data Excel tidak valid: {e}"))?;
    tulis(&l).map_err(|e| format!("Excel gagal dibuat: {e}"))
}
