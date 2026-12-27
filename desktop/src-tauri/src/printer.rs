//! Pengiriman byte ke printer thermal, tanpa jendela cetak:
//!   • Windows — spooler (USB, Bluetooth, atau printer bersama yang sudah terpasang di Windows);
//!   • macOS / Linux — CUPS (`lp -o raw`);
//!   • semua sistem — printer jaringan (LAN / Wi-Fi) lewat port 9100.

use serde::{Deserialize, Serialize};
use std::io::Write;
use std::net::{IpAddr, SocketAddr, TcpStream};
use std::path::Path;
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "jenis", rename_all = "lowercase")]
pub enum Tujuan {
    /// Printer yang terpasang di komputer ini.
    Sistem { nama: String },
    /// Printer LAN / Wi-Fi: "192.168.1.50" atau "192.168.1.50:9100".
    Jaringan { alamat: String },
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct Pengaturan {
    pub tujuan: Option<Tujuan>,
    pub lebar: u16,
    pub potong: bool,
    pub laci: bool,
    /// Cetak struk begitu pembayaran selesai, tanpa menekan tombol Cetak.
    pub otomatis: bool,
}

impl Default for Pengaturan {
    fn default() -> Self {
        Self { tujuan: None, lebar: 58, potong: false, laci: false, otomatis: true }
    }
}

impl Pengaturan {
    pub fn baca(file: &Path) -> Self {
        std::fs::read(file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
    }
    pub fn simpan(&self, file: &Path) -> Result<(), String> {
        if let Some(Tujuan::Jaringan { alamat }) = &self.tujuan {
            alamat_jaringan(alamat)?;
        }
        let isi = serde_json::to_vec_pretty(self).map_err(|e| e.to_string())?;
        crate::antrean::tulis_aman(file, &isi).map_err(|e| format!("Pengaturan printer gagal disimpan: {e}"))
    }
}

/// Hanya alamat jaringan lokal dan port printer, supaya halaman web tidak bisa memakai aplikasi
/// ini untuk mengirim data ke komputer lain.
pub fn alamat_jaringan(teks: &str) -> Result<SocketAddr, String> {
    let teks = teks.trim();
    let alamat = teks
        .parse::<SocketAddr>()
        .or_else(|_| teks.parse::<IpAddr>().map(|ip| SocketAddr::new(ip, 9100)))
        .map_err(|_| "Alamat printer harus berupa IP, contoh 192.168.1.50".to_string())?;
    let lokal = match alamat.ip() {
        IpAddr::V4(ip) => ip.is_private() || ip.is_link_local(),
        IpAddr::V6(_) => false,
    };
    if !lokal {
        return Err("Alamat printer harus berada di jaringan lokal (192.168.x.x, 10.x.x.x, atau 172.16–31.x.x)".into());
    }
    if !(9100..=9109).contains(&alamat.port()) {
        return Err("Port printer harus 9100 sampai 9109".into());
    }
    Ok(alamat)
}

fn kirim_tcp(alamat: SocketAddr, data: &[u8]) -> Result<(), String> {
    let gagal = |e: std::io::Error| format!("Printer {} tidak menjawab. Pastikan printer menyala dan satu jaringan. ({e})", alamat.ip());
    let mut s = TcpStream::connect_timeout(&alamat, Duration::from_secs(3)).map_err(gagal)?;
    s.set_write_timeout(Some(Duration::from_secs(5))).map_err(gagal)?;
    s.write_all(data).and_then(|_| s.flush()).map_err(gagal)
}

pub fn kirim(tujuan: &Tujuan, data: &[u8]) -> Result<(), String> {
    match tujuan {
        Tujuan::Jaringan { alamat } => kirim_tcp(alamat_jaringan(alamat)?, data),
        Tujuan::Sistem { nama } => {
            if !daftar()?.iter().any(|n| n == nama) {
                return Err(format!("Printer \"{nama}\" tidak ditemukan. Pilih ulang di Pengaturan Printer."));
            }
            sistem::kirim(nama, data)
        }
    }
}

/// Nama semua printer yang terpasang di komputer.
pub fn daftar() -> Result<Vec<String>, String> {
    sistem::daftar()
}

#[cfg(not(windows))]
mod sistem {
    use std::io::Write;
    use std::process::{Command, Stdio};

    pub fn daftar() -> Result<Vec<String>, String> {
        // `lpstat -e` = satu nama per baris, tidak bergantung bahasa sistem. CUPS tidak terpasang → kosong.
        let Ok(o) = Command::new("lpstat").arg("-e").output() else { return Ok(vec![]) };
        Ok(String::from_utf8_lossy(&o.stdout).lines().map(|l| l.trim().to_string()).filter(|l| !l.is_empty()).collect())
    }

    pub fn kirim(nama: &str, data: &[u8]) -> Result<(), String> {
        let mut p = Command::new("lp")
            .args(["-d", nama, "-o", "raw", "-t", "Struk Bizgrow"])
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|e| format!("Perintah cetak tidak bisa dijalankan: {e}"))?;
        let tulis = p.stdin.take().map(|mut s| s.write_all(data)).unwrap_or(Ok(()));
        let o = p.wait_with_output().map_err(|e| e.to_string())?;
        if !o.status.success() || tulis.is_err() {
            return Err(format!("Printer menolak struk: {}", String::from_utf8_lossy(&o.stderr).trim()));
        }
        Ok(())
    }
}

#[cfg(windows)]
mod sistem {
    use windows_sys::Win32::Foundation::GetLastError;
    use windows_sys::Win32::Graphics::Printing::{
        ClosePrinter, EndDocPrinter, EndPagePrinter, EnumPrintersW, OpenPrinterW, StartDocPrinterW, StartPagePrinter, WritePrinter,
        DOC_INFO_1W, PRINTER_ENUM_CONNECTIONS, PRINTER_ENUM_LOCAL, PRINTER_HANDLE, PRINTER_INFO_4W,
    };

    fn lebar(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn daftar() -> Result<Vec<String>, String> {
        let jenis = PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS;
        let (mut perlu, mut n) = (0u32, 0u32);
        // SAFETY: panggilan pertama hanya menanyakan ukuran; penampung kedua cukup besar dan sejajar 8 byte.
        unsafe {
            EnumPrintersW(jenis, std::ptr::null(), 4, std::ptr::null_mut(), 0, &mut perlu, &mut n);
            if perlu == 0 {
                return Ok(vec![]);
            }
            let mut buf = vec![0u64; (perlu as usize).div_ceil(8)];
            let ukuran = (buf.len() * 8) as u32;
            if EnumPrintersW(jenis, std::ptr::null(), 4, buf.as_mut_ptr().cast(), ukuran, &mut perlu, &mut n) == 0 {
                return Err(format!("Daftar printer tidak bisa dibaca (kode {})", GetLastError()));
            }
            let info = std::slice::from_raw_parts(buf.as_ptr().cast::<PRINTER_INFO_4W>(), n as usize);
            Ok(info
                .iter()
                .filter(|p| !p.pPrinterName.is_null())
                .map(|p| {
                    let mut l = 0;
                    while *p.pPrinterName.add(l) != 0 {
                        l += 1;
                    }
                    String::from_utf16_lossy(std::slice::from_raw_parts(p.pPrinterName, l))
                })
                .collect())
        }
    }

    pub fn kirim(nama: &str, data: &[u8]) -> Result<(), String> {
        let (mut nama_w, mut judul, mut raw) = (lebar(nama), lebar("Struk Bizgrow"), lebar("RAW"));
        // SAFETY: semua penunjuk mengarah ke penampung yang hidup sampai akhir fungsi; printer selalu ditutup.
        unsafe {
            let mut h: PRINTER_HANDLE = std::mem::zeroed();
            if OpenPrinterW(nama_w.as_mut_ptr(), &mut h, std::ptr::null()) == 0 {
                return Err(format!("Printer \"{nama}\" tidak bisa dibuka (kode {})", GetLastError()));
            }
            let dok = DOC_INFO_1W { pDocName: judul.as_mut_ptr(), pOutputFile: std::ptr::null_mut(), pDatatype: raw.as_mut_ptr() };
            let mut hasil = Ok(());
            if StartDocPrinterW(h, 1, &dok) == 0 {
                hasil = Err(format!("Printer \"{nama}\" menolak struk (kode {})", GetLastError()));
            } else {
                StartPagePrinter(h);
                let mut mulai = 0;
                while mulai < data.len() {
                    let mut tertulis = 0u32;
                    let ok = WritePrinter(h, data[mulai..].as_ptr().cast(), (data.len() - mulai) as u32, &mut tertulis);
                    if ok == 0 || tertulis == 0 {
                        hasil = Err(format!("Struk terputus saat dikirim ke \"{nama}\" (kode {})", GetLastError()));
                        break;
                    }
                    mulai += tertulis as usize;
                }
                EndPagePrinter(h);
                EndDocPrinter(h);
            }
            ClosePrinter(h);
            hasil
        }
    }
}

#[cfg(test)]
mod uji {
    use super::*;
    use std::io::Read;

    #[test]
    fn hanya_printer_di_jaringan_lokal() {
        assert_eq!(alamat_jaringan("192.168.1.50").unwrap().port(), 9100);
        assert_eq!(alamat_jaringan(" 10.0.0.9:9101 ").unwrap().port(), 9101);
        for x in ["8.8.8.8", "127.0.0.1", "192.168.1.1:80", "192.168.1.1:22", "contoh.com", "", "[::1]:9100", "0.0.0.0", "169.254.1.1:3389"] {
            assert!(alamat_jaringan(x).is_err(), "{x} seharusnya ditolak");
        }
    }

    #[test]
    fn kirim_lewat_jaringan_utuh() {
        let server = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let alamat = server.local_addr().unwrap();
        let t = std::thread::spawn(move || {
            let mut isi = Vec::new();
            server.accept().unwrap().0.read_to_end(&mut isi).unwrap();
            isi
        });
        let data: Vec<u8> = (0..50_000u32).map(|i| i as u8).collect();
        kirim_tcp(alamat, &data).unwrap();
        assert_eq!(t.join().unwrap(), data);
    }

    #[test]
    fn printer_tak_dikenal_ditolak() {
        let e = kirim(&Tujuan::Sistem { nama: "-o tidak-ada".into() }, b"x").unwrap_err();
        assert!(e.contains("tidak ditemukan"), "{e}");
    }

    #[test]
    fn pengaturan_tersimpan() {
        let d = tempfile::tempdir().unwrap();
        let f = d.path().join("printer.json");
        assert_eq!(Pengaturan::baca(&f), Pengaturan::default());
        let p = Pengaturan { tujuan: Some(Tujuan::Jaringan { alamat: "192.168.1.50".into() }), lebar: 80, potong: true, laci: true, otomatis: false };
        p.simpan(&f).unwrap();
        assert_eq!(Pengaturan::baca(&f), p);
        assert!(Pengaturan { tujuan: Some(Tujuan::Jaringan { alamat: "8.8.8.8".into() }), ..p }.simpan(&f).is_err());
        std::fs::write(&f, b"{rusak").unwrap();
        assert_eq!(Pengaturan::baca(&f), Pengaturan::default());
    }

    /// Dijalankan di CI: printer sungguhan milik sistem operasi yang menulis ke file.
    #[test]
    #[ignore = "butuh env BIZGROW_UJI_PRINTER dan BIZGROW_UJI_HASIL"]
    fn kirim_ke_printer_sistem() {
        let nama = std::env::var("BIZGROW_UJI_PRINTER").unwrap();
        let hasil = std::env::var("BIZGROW_UJI_HASIL").unwrap();
        let data = b"\x1b@STRUK UJI BIZGROW\n\x1dV\x42\x00";
        assert!(daftar().unwrap().contains(&nama), "{:?}", daftar());
        kirim(&Tujuan::Sistem { nama }, data).unwrap();
        for _ in 0..40 {
            std::thread::sleep(Duration::from_millis(500));
            if std::fs::read(&hasil).is_ok_and(|b| b == data) {
                return;
            }
        }
        panic!("isi yang keluar dari printer: {:?}", std::fs::read(&hasil));
    }
}
