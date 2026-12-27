//! Kasir offline: penjualan disimpan di komputer sampai internet kembali.
//!
//! Satu transaksi = satu file, ditulis ke file sementara, dipaksa ke cakram, lalu diganti nama.
//! Listrik mati di tengah penyimpanan tidak merusak transaksi lain. File baru dihapus setelah server
//! memastikan transaksinya tercatat; nomor order yang sama tidak akan dicatat dua kali oleh server.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Transaksi {
    /// `ORD-<13 digit milidetik>-<4 sampai 12 huruf besar/angka>`; server membaca waktu penjualan dari sini.
    pub nomor: String,
    /// Unit usaha pemilik transaksi (bagian alamat /finance/<slug>/pos).
    pub slug: String,
    pub total: f64,
    /// Isi kiriman ke server, persis seperti checkout biasa.
    pub kiriman: Value,
    /// Alasan penolakan terakhir dari server (kosong = tinggal menunggu internet).
    #[serde(default)]
    pub galat: Option<String>,
}

const MAKS_TRANSAKSI: usize = 5_000;
const MAKS_KIRIMAN: usize = 256 * 1024;
const MAKS_KATALOG: usize = 32 * 1024 * 1024;

pub fn tulis_aman(file: &Path, isi: &[u8]) -> io::Result<()> {
    let folder = file.parent().ok_or_else(|| io::Error::other("folder tidak valid"))?;
    fs::create_dir_all(folder)?;
    let sementara = file.with_extension("tmp");
    let mut f = fs::File::create(&sementara)?;
    f.write_all(isi)?;
    f.sync_all()?;
    drop(f);
    fs::rename(&sementara, file)?;
    #[cfg(unix)]
    fs::File::open(folder)?.sync_all()?;
    Ok(())
}

/// Nomor order menjadi nama file, jadi bentuknya diperiksa ketat (tidak bisa keluar dari folder).
fn nomor_sah(n: &str) -> bool {
    let Some(sisa) = n.strip_prefix("ORD-") else { return false };
    let Some((waktu, acak)) = sisa.split_once('-') else { return false };
    waktu.len() == 13
        && waktu.bytes().all(|b| b.is_ascii_digit())
        && (4..=12).contains(&acak.len())
        && acak.bytes().all(|b| b.is_ascii_uppercase() || b.is_ascii_digit())
}

fn slug_sah(s: &str) -> bool {
    (1..=120).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

pub struct Simpanan {
    dasar: PathBuf,
}

impl Simpanan {
    pub fn baru(dasar: PathBuf) -> Self {
        Self { dasar }
    }
    fn file(&self, nomor: &str) -> Result<PathBuf, String> {
        if !nomor_sah(nomor) {
            return Err("Nomor transaksi tidak valid".into());
        }
        Ok(self.dasar.join("antrean").join(format!("{nomor}.json")))
    }

    pub fn simpan(&self, t: &Transaksi) -> Result<(), String> {
        let file = self.file(&t.nomor)?;
        if !slug_sah(&t.slug) {
            return Err("Unit usaha tidak valid".into());
        }
        if !t.total.is_finite() || t.total < 0.0 || !t.kiriman.is_object() {
            return Err("Isi transaksi tidak valid".into());
        }
        let isi = serde_json::to_vec(t).map_err(|e| e.to_string())?;
        if isi.len() > MAKS_KIRIMAN {
            return Err("Transaksi terlalu besar untuk disimpan".into());
        }
        if !file.exists() && self.nama_file().len() >= MAKS_TRANSAKSI {
            return Err("Terlalu banyak transaksi menunggu. Sambungkan internet dulu.".into());
        }
        tulis_aman(&file, &isi).map_err(|e| format!("Transaksi GAGAL disimpan di komputer: {e}"))
    }

    fn nama_file(&self) -> Vec<PathBuf> {
        let Ok(isi) = fs::read_dir(self.dasar.join("antrean")) else { return vec![] };
        let mut hasil: Vec<_> = isi
            .flatten()
            .map(|e| e.path())
            .filter(|p| p.extension().is_some_and(|x| x == "json") && p.file_stem().and_then(|s| s.to_str()).is_some_and(nomor_sah))
            .collect();
        hasil.sort(); // nomor diawali waktu → urut dari yang paling lama
        hasil
    }

    pub fn daftar(&self) -> Vec<Transaksi> {
        self.nama_file().iter().filter_map(|p| serde_json::from_slice(&fs::read(p).ok()?).ok()).collect()
    }

    /// Catat alasan penolakan server; transaksinya tetap tersimpan.
    pub fn tandai(&self, nomor: &str, galat: Option<String>) -> Result<(), String> {
        let file = self.file(nomor)?;
        let mut t: Transaksi =
            fs::read(&file).ok().and_then(|b| serde_json::from_slice(&b).ok()).ok_or("Transaksi tidak ditemukan")?;
        t.galat = galat.map(|g| g.chars().take(300).collect());
        self.simpan(&t)
    }

    /// `buang = false`: sudah tercatat di server. `buang = true`: dibatalkan kasir → dipindah ke folder
    /// `dibuang`, bukan dihapus, supaya masih bisa ditelusuri.
    pub fn selesai(&self, nomor: &str, buang: bool) -> Result<(), String> {
        let file = self.file(nomor)?;
        let hasil = if buang {
            let folder = self.dasar.join("dibuang");
            fs::create_dir_all(&folder).and_then(|_| fs::rename(&file, folder.join(format!("{nomor}.json"))))
        } else {
            fs::remove_file(&file)
        };
        match hasil {
            Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e.to_string()),
            _ => Ok(()),
        }
    }

    /// Salinan daftar produk per unit, dipakai layar kasir offline.
    pub fn simpan_katalog(&self, slug: &str, isi: &Value) -> Result<(), String> {
        if !slug_sah(slug) || !isi.is_object() {
            return Err("Katalog tidak valid".into());
        }
        let data = serde_json::to_vec(isi).map_err(|e| e.to_string())?;
        if data.len() > MAKS_KATALOG {
            return Err("Katalog terlalu besar".into());
        }
        let file = self.dasar.join("katalog").join(format!("{slug}.json"));
        if fs::read(&file).is_ok_and(|lama| lama == data) {
            return Ok(());
        }
        tulis_aman(&file, &data).map_err(|e| e.to_string())
    }

    pub fn katalog(&self) -> Vec<Value> {
        let Ok(isi) = fs::read_dir(self.dasar.join("katalog")) else { return vec![] };
        let mut file: Vec<_> = isi.flatten().map(|e| e.path()).filter(|p| p.extension().is_some_and(|x| x == "json")).collect();
        file.sort();
        file.iter().filter_map(|p| serde_json::from_slice(&fs::read(p).ok()?).ok()).collect()
    }
}

#[cfg(test)]
mod uji {
    use super::*;
    use serde_json::json;

    fn trx(nomor: &str) -> Transaksi {
        Transaksi { nomor: nomor.into(), slug: "kedai-senja".into(), total: 15000.0, kiriman: json!({"cart": [{"id": "p1", "qty": 1}]}), galat: None }
    }

    #[test]
    fn simpan_urut_dan_selesai() {
        let d = tempfile::tempdir().unwrap();
        let s = Simpanan::baru(d.path().into());
        assert!(s.daftar().is_empty());
        s.simpan(&trx("ORD-1798388304129-BBBB")).unwrap();
        s.simpan(&trx("ORD-1798388304128-AAAA")).unwrap();
        s.simpan(&trx("ORD-1798388304128-AAAA")).unwrap(); // simpan ulang tidak menggandakan
        let n: Vec<_> = s.daftar().into_iter().map(|t| t.nomor).collect();
        assert_eq!(n, ["ORD-1798388304128-AAAA", "ORD-1798388304129-BBBB"]);

        s.tandai("ORD-1798388304128-AAAA", Some("Uang kurang".into())).unwrap();
        assert_eq!(s.daftar()[0].galat.as_deref(), Some("Uang kurang"));
        assert_eq!(s.daftar()[0].kiriman["cart"][0]["id"], "p1");

        s.selesai("ORD-1798388304128-AAAA", false).unwrap();
        s.selesai("ORD-1798388304128-AAAA", false).unwrap(); // dua kali tetap aman
        s.selesai("ORD-1798388304129-BBBB", true).unwrap();
        assert!(s.daftar().is_empty());
        assert!(d.path().join("dibuang/ORD-1798388304129-BBBB.json").exists());
    }

    #[test]
    fn nama_berbahaya_ditolak() {
        let d = tempfile::tempdir().unwrap();
        let s = Simpanan::baru(d.path().join("data"));
        for n in ["../../etc/passwd", "ORD-1798388304128-../x", "ORD-1798388304128-aaaa", "ORD-1-AAAA", "ORD-1798388304128", ""] {
            assert!(s.simpan(&trx(n)).is_err(), "{n}");
            assert!(s.selesai(n, true).is_err(), "{n}");
        }
        let mut t = trx("ORD-1798388304128-AAAA");
        t.slug = "../x".into();
        assert!(s.simpan(&t).is_err());
        assert!(s.simpan_katalog("../x", &json!({})).is_err());
        assert!(!d.path().join("data").exists());
    }

    #[test]
    fn file_rusak_tidak_mengganggu_yang_lain() {
        let d = tempfile::tempdir().unwrap();
        let s = Simpanan::baru(d.path().into());
        s.simpan(&trx("ORD-1798388304128-AAAA")).unwrap();
        fs::write(d.path().join("antrean/ORD-1798388304129-BBBB.json"), b"{\"nomor\":").unwrap();
        fs::write(d.path().join("antrean/ORD-1798388304130-CCCC.tmp"), b"setengah").unwrap();
        assert_eq!(s.daftar().len(), 1);
    }

    #[test]
    fn katalog_tersimpan_per_unit() {
        let d = tempfile::tempdir().unwrap();
        let s = Simpanan::baru(d.path().into());
        s.simpan_katalog("kedai", &json!({"slug": "kedai", "v": 1})).unwrap();
        s.simpan_katalog("kedai", &json!({"slug": "kedai", "v": 2})).unwrap();
        s.simpan_katalog("toko", &json!({"slug": "toko"})).unwrap();
        let k = s.katalog();
        assert_eq!(k.len(), 2);
        assert_eq!(k[0]["v"], 2);
    }
}
