//! Penyusun struk kasir: data transaksi → perintah ESC/POS (bahasa printer thermal).
//!
//! Halaman web hanya mengirim DATA struk, bukan byte mentah. Semua teks dibersihkan di sini,
//! sehingga nama produk atau pelanggan tidak bisa menyelipkan perintah ke printer.

use serde::Deserialize;

#[derive(Debug, Clone, Deserialize)]
pub struct Item {
    pub nama: String,
    pub qty: f64,
    pub harga: f64,
    #[serde(default)]
    pub catatan: String,
}

/// Baris "label ........ nilai" (diskon, service, PB1, pembayaran).
#[derive(Debug, Clone, Deserialize)]
pub struct Baris {
    pub label: String,
    pub nilai: f64,
}

/// Baris keterangan bebas (kasir, pelanggan, meja, antrean, isian khas).
#[derive(Debug, Clone, Deserialize)]
pub struct Info {
    pub label: String,
    pub nilai: String,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default)]
pub struct Struk {
    pub usaha: String,
    pub nomor: String,
    pub waktu: String,
    pub info: Vec<Info>,
    pub items: Vec<Item>,
    pub rincian: Vec<Baris>,
    pub total: f64,
    pub bayar: Vec<Baris>,
    pub kembali: f64,
    pub kaki: String,
}

const ESC: u8 = 0x1b;
const GS: u8 = 0x1d;
/// Buka laci kas (konektor RJ11 di belakang printer).
pub const BUKA_LACI: [u8; 5] = [ESC, b'p', 0, 25, 250];
/// Batas baris barang; satu transaksi di server juga maksimal 200 baris.
const MAKS_ITEM: usize = 200;

/// Teks → ASCII yang aman dicetak: huruf beraksen disederhanakan, karakter kendali dan emoji dibuang.
pub fn bersih(teks: &str) -> String {
    let mut hasil = String::with_capacity(teks.len());
    for c in teks.chars() {
        match c {
            ' '..='~' => hasil.push(c),
            '\t' | '\n' | '\r' | '\u{a0}' => hasil.push(' '),
            'à'..='å' | 'ā' => hasil.push('a'),
            'è'..='ë' | 'ē' => hasil.push('e'),
            'ì'..='ï' => hasil.push('i'),
            'ò'..='ö' => hasil.push('o'),
            'ù'..='ü' => hasil.push('u'),
            'À'..='Å' => hasil.push('A'),
            'È'..='Ë' => hasil.push('E'),
            'Ì'..='Ï' => hasil.push('I'),
            'Ò'..='Ö' => hasil.push('O'),
            'Ù'..='Ü' => hasil.push('U'),
            'ç' => hasil.push('c'),
            'ñ' => hasil.push('n'),
            '–' | '—' | '−' => hasil.push('-'),
            '‘' | '’' => hasil.push('\''),
            '“' | '”' => hasil.push('"'),
            '×' => hasil.push('x'),
            '•' | '·' => hasil.push('-'),
            '…' => hasil.push_str("..."),
            _ => {}
        }
    }
    hasil.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// 1234567 → "1.234.567"
pub fn angka(n: f64) -> String {
    let bulat = if n.is_finite() { n.round() as i64 } else { 0 };
    let s = bulat.unsigned_abs().to_string();
    let mut hasil = String::new();
    for (i, c) in s.chars().enumerate() {
        if i > 0 && (s.len() - i) % 3 == 0 {
            hasil.push('.');
        }
        hasil.push(c);
    }
    if bulat < 0 { format!("-{hasil}") } else { hasil }
}

fn jumlah(q: f64) -> String {
    if q.fract() == 0.0 { angka(q) } else { format!("{q}").replace('.', ",") }
}

/// Bungkus teks per kata; kata yang lebih panjang dari kertas dipotong.
fn bungkus(teks: &str, lebar: usize) -> Vec<String> {
    let mut hasil: Vec<String> = Vec::new();
    let mut kini = String::new();
    for kata in teks.split(' ').filter(|k| !k.is_empty()) {
        let mut sisa = kata;
        if !kini.is_empty() {
            if kini.len() + 1 + sisa.len() <= lebar {
                kini.push(' ');
                kini.push_str(sisa);
                continue;
            }
            hasil.push(std::mem::take(&mut kini));
        }
        while sisa.len() > lebar {
            let (a, b) = sisa.split_at(lebar); // aman: teks sudah ASCII
            hasil.push(a.to_string());
            sisa = b;
        }
        kini = sisa.to_string();
    }
    if !kini.is_empty() {
        hasil.push(kini);
    }
    hasil
}

/// "kiri          kanan"; kalau tidak muat, kiri dibungkus dan kanan tetap rata kanan.
fn dua_kolom(kiri: &str, kanan: &str, lebar: usize) -> Vec<String> {
    let kanan: String = kanan.chars().take(lebar).collect();
    if kiri.len() + 1 + kanan.len() <= lebar {
        return vec![format!("{kiri}{}{kanan}", " ".repeat(lebar - kiri.len() - kanan.len()))];
    }
    let mut baris = bungkus(kiri, lebar);
    let akhir = baris.pop().unwrap_or_default();
    if akhir.len() + 1 + kanan.len() <= lebar {
        baris.push(format!("{akhir}{}{kanan}", " ".repeat(lebar - akhir.len() - kanan.len())));
    } else {
        baris.push(akhir);
        baris.push(format!("{kanan:>lebar$}"));
    }
    baris
}

/// Jumlah huruf per baris menurut lebar kertas (font A).
pub fn kolom(lebar_mm: u16) -> usize {
    if lebar_mm >= 80 { 48 } else { 32 }
}

struct Kertas {
    data: Vec<u8>,
    lebar: usize,
}

impl Kertas {
    fn kirim(&mut self, b: &[u8]) {
        self.data.extend_from_slice(b);
    }
    fn baris(&mut self, s: &str) {
        self.data.extend_from_slice(s.as_bytes());
        self.data.push(b'\n');
    }
    fn tebal(&mut self, ya: bool) {
        self.kirim(&[ESC, b'E', ya as u8]);
    }
    fn tengah(&mut self, ya: bool) {
        self.kirim(&[ESC, b'a', ya as u8]);
    }
    fn besar(&mut self, ya: bool) {
        self.kirim(&[GS, b'!', if ya { 0x11 } else { 0 }]);
    }
    fn garis(&mut self) {
        let g = "-".repeat(self.lebar);
        self.baris(&g);
    }
    fn kolom(&mut self, kiri: &str, kanan: &str) {
        for b in dua_kolom(kiri, kanan, self.lebar) {
            self.baris(&b);
        }
    }
}

pub fn susun(s: &Struk, lebar_mm: u16, potong: bool, laci: bool) -> Vec<u8> {
    let lebar = kolom(lebar_mm);
    let mut k = Kertas { data: Vec::with_capacity(1024), lebar };
    k.kirim(&[ESC, b'@']);
    if laci {
        k.kirim(&BUKA_LACI); // dibuka lebih dulu supaya kasir tidak menunggu kertas
    }

    k.tengah(true);
    k.tebal(true);
    k.besar(true);
    for b in bungkus(&bersih(&s.usaha), lebar / 2) {
        k.baris(&b);
    }
    k.besar(false);
    k.tebal(false);
    for t in [&s.waktu, &s.nomor] {
        for b in bungkus(&bersih(t), lebar) {
            k.baris(&b);
        }
    }
    k.tengah(false);
    k.garis();

    let info: Vec<_> = s.info.iter().filter(|i| !bersih(&i.nilai).is_empty()).take(20).collect();
    for i in &info {
        k.kolom(&bersih(&i.label), &bersih(&i.nilai));
    }
    if !info.is_empty() {
        k.garis();
    }

    for i in s.items.iter().take(MAKS_ITEM) {
        for b in bungkus(&bersih(&i.nama), lebar) {
            k.baris(&b);
        }
        k.kolom(&format!("  {} x {}", jumlah(i.qty), angka(i.harga)), &angka(i.qty * i.harga));
        let catatan = bersih(&i.catatan);
        if !catatan.is_empty() {
            for b in bungkus(&catatan, lebar - 4) {
                k.baris(&format!("  * {b}"));
            }
        }
    }
    k.garis();

    for r in s.rincian.iter().take(20) {
        k.kolom(&bersih(&r.label), &angka(r.nilai));
    }
    k.tebal(true);
    k.kirim(&[GS, b'!', 0x01]); // tinggi dua kali, lebar tetap → kolom tidak bergeser
    k.kolom("TOTAL", &format!("Rp{}", angka(s.total)));
    k.besar(false);
    k.tebal(false);
    for b in s.bayar.iter().take(10) {
        k.kolom(&bersih(&b.label), &angka(b.nilai));
    }
    if s.kembali > 0.0 {
        k.kolom("Kembali", &angka(s.kembali));
    }

    let kaki = bersih(&s.kaki);
    if !kaki.is_empty() {
        k.garis();
        k.tengah(true);
        for b in bungkus(&kaki, lebar) {
            k.baris(&b);
        }
        k.tengah(false);
    }
    k.kirim(b"\n\n\n");
    if potong {
        k.kirim(&[GS, b'V', 66, 0]);
    }
    k.data
}

#[cfg(test)]
mod uji {
    use super::*;

    fn contoh() -> Struk {
        Struk {
            usaha: "Kedai Kopi Senja".into(),
            nomor: "ORD-1798388304128-A1B2".into(),
            waktu: "27/12/2026 16.30".into(),
            info: vec![Info { label: "Kasir".into(), nilai: "Budi".into() }, Info { label: "Meja".into(), nilai: "".into() }],
            items: vec![
                Item { nama: "Es Kopi Susu Gula Aren Ukuran Besar Sekali".into(), qty: 2.0, harga: 18000.0, catatan: "tanpa es".into() },
                Item { nama: "Roti".into(), qty: 1.0, harga: 7500.0, catatan: String::new() },
            ],
            rincian: vec![Baris { label: "Diskon".into(), nilai: -3500.0 }],
            total: 40000.0,
            bayar: vec![Baris { label: "TUNAI".into(), nilai: 50000.0 }],
            kembali: 10000.0,
            kaki: "Terima kasih".into(),
        }
    }

    /// Buang perintah ESC/POS yang dipakai di atas → teks biasa.
    fn teks(data: &[u8]) -> String {
        let mut hasil = String::new();
        let mut i = 0;
        while i < data.len() {
            match (data[i], data.get(i + 1)) {
                (ESC, Some(b'@')) => i += 2,
                (ESC, Some(b'p')) => i += 5,
                (ESC, Some(_)) => i += 3,
                (GS, Some(b'V')) => i += 4,
                (GS, Some(_)) => i += 3,
                (b, _) => {
                    hasil.push(b as char);
                    i += 1;
                }
            }
        }
        hasil
    }

    #[test]
    fn format_angka() {
        assert_eq!(angka(0.0), "0");
        assert_eq!(angka(999.0), "999");
        assert_eq!(angka(1000.0), "1.000");
        assert_eq!(angka(1234567.0), "1.234.567");
        assert_eq!(angka(-3500.0), "-3.500");
        assert_eq!(angka(f64::NAN), "0");
    }

    #[test]
    fn tidak_ada_baris_melewati_kertas() {
        for mm in [58, 80] {
            let t = teks(&susun(&contoh(), mm, true, true));
            for b in t.lines() {
                assert!(b.len() <= kolom(mm), "{mm} mm: {b:?}");
            }
            assert!(t.contains("36.000") && t.contains("Rp40.000") && t.contains("10.000") && t.contains("-3.500"));
            assert!(!t.contains("Meja"), "keterangan kosong tidak dicetak");
        }
    }

    #[test]
    fn teks_tidak_bisa_menyelipkan_perintah_printer() {
        let mut s = contoh();
        s.items[0].nama = "Kopi\u{1b}p\u{0}\u{19}\u{fa}\u{1d}V\u{0}".into();
        s.kaki = "\u{1b}@halo\u{10}\u{14}".into();
        let data = susun(&s, 58, false, false);
        assert!(!data.windows(2).any(|w| w == [ESC, b'p'] || w == [GS, b'V']));
        assert_eq!(data.windows(2).filter(|w| *w == [ESC, b'@']).count(), 1);
    }

    #[test]
    fn laci_dan_potong_hanya_kalau_diminta() {
        let ya = susun(&contoh(), 58, true, true);
        assert!(ya.windows(5).any(|w| w == BUKA_LACI));
        assert!(ya.windows(2).any(|w| w == [GS, b'V']));
        let tidak = susun(&contoh(), 58, false, false);
        assert!(!tidak.windows(5).any(|w| w == BUKA_LACI));
        assert!(!tidak.windows(2).any(|w| w == [GS, b'V']));
    }

    #[test]
    fn huruf_khusus() {
        assert_eq!(bersih("Café — “Señor” 🍜 Rp 5.000"), "Cafe - \"Senor\" Rp 5.000");
        assert_eq!(bungkus("abcdefghij", 4), vec!["abcd", "efgh", "ij"]);
        assert_eq!(dua_kolom("abc", "123456", 8), vec!["abc", "  123456"]);
    }
}
