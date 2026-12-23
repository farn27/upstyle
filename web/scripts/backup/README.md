# Backup database otomatis

Setiap malam pukul 02.30 WIB, VPS membuat salinan database Bizgrow, mengenkripsinya, memeriksanya, lalu mengirim salinannya ke luar VPS. Setiap Minggu, backup terbaru dicoba dipulihkan ke database sementara untuk memastikan isinya bisa dipakai. Kasir tetap bisa berjualan selama backup berjalan.

Yang disimpan: 7 harian, 5 mingguan, dan 6 bulanan. Sisanya dihapus otomatis.

Yang **tidak** ikut: foto dan berkas unggahan (Supabase/R2), Redis, dan isi environment Vercel. Simpan `ENCRYPTION_KEY` di tempat terpisah. Tanpa kunci itu, data yang dienkripsi aplikasi tidak bisa dibaca walau database-nya pulih.

## 1. Pasang di VPS

Butuh sekitar dua kali ukuran database sebagai ruang disk kosong, dan akun admin MySQL (dipakai sekali, tidak disimpan).

```bash
mkdir -p ~/bizgrow-backup && cd ~/bizgrow-backup
for f in bizgrow-backup pasang.sh bizgrow-backup.service bizgrow-backup.timer; do
  curl -fsSLO "https://raw.githubusercontent.com/farn27/upstyle/main/web/scripts/backup/$f"
done
sudo bash pasang.sh
```

Pemasangan langsung membuat backup pertama dan mencoba memulihkannya. Jadwal hanya diaktifkan kalau keduanya berhasil.

**Simpan kunci yang ditampilkan di akhir, di luar VPS** (pengelola password atau kertas). Kalau VPS hilang dan kuncinya ikut hilang, semua backup tidak bisa dibuka.

## 2. Kirim salinan ke luar VPS

Tanpa langkah ini, backup ikut hilang kalau VPS rusak. Contoh memakai Cloudflare R2:

1. Di dashboard Cloudflare, buka R2, buat bucket privat bernama `bizgrow-backup`.
2. Buat API token R2 dengan izin **Object Read & Write**, hanya untuk bucket itu.
3. Di VPS: `sudo apt install rclone`, lalu `sudo mkdir -p /root/.config/rclone` dan `sudo nano /root/.config/rclone/rclone.conf`. Isi:

   ```ini
   [r2]
   type = s3
   provider = Cloudflare
   access_key_id = ISI_DARI_CLOUDFLARE
   secret_access_key = ISI_DARI_CLOUDFLARE
   endpoint = https://ID_AKUN.r2.cloudflarestorage.com
   no_check_bucket = true
   ```

4. `sudo chmod 600 /root/.config/rclone/rclone.conf`
5. `sudo nano /etc/bizgrow-backup.conf`, isi `TUJUAN_LUAR=r2:bizgrow-backup`
6. Coba: `sudo bizgrow-backup jalankan`. Harus muncul "Terkirim ke r2:bizgrow-backup".

Google Drive juga bisa lewat rclone, tetapi perlu membuat client ID Google sendiri karena client ID bawaan rclone dihentikan pada 2026.

## 3. Dapat peringatan kalau gagal

1. Buat akun di healthchecks.io, tambah satu check: period 1 hari, grace 3 jam.
2. Salin alamat ping-nya ke `PING_URL=` di `/etc/bizgrow-backup.conf`.

Email dikirim kalau backup gagal, dan juga kalau VPS mati sehingga backup tidak jalan sama sekali. Yang dikirim hanya tanda mulai, berhasil, atau gagal.

## Perintah sehari-hari

| Perintah | Guna |
| --- | --- |
| `sudo bizgrow-backup jalankan` | Backup sekarang, misalnya sebelum mengubah skema |
| `sudo bizgrow-backup daftar` | Lihat semua backup |
| `sudo bizgrow-backup uji` | Coba pulihkan backup terbaru ke database sementara |
| `systemctl list-timers bizgrow-backup.timer` | Kapan jadwal berikutnya |
| `journalctl -u bizgrow-backup -n 50` | Catatan proses terakhir |

## Memulihkan data

```bash
sudo bizgrow-backup daftar
sudo bizgrow-backup pulihkan bizgrow-20261223-023000.sql.gz.gpg
```

Hasilnya masuk ke database **baru** (`…_pulih_tanggal_jam`). Database yang sedang dipakai tidak pernah ditimpa. Setelah isinya diperiksa, arahkan `DATABASE_URL` di Vercel ke database baru itu, atau salin baris yang hilang saja.

Kalau VPS-nya hilang, di VPS baru:

1. Pasang MySQL dan buat database kosong bernama sama.
2. Simpan kunci lama ke `/etc/bizgrow-backup.kunci`, lalu `sudo chmod 600 /etc/bizgrow-backup.kunci`.
3. Atur rclone seperti langkah 2 di atas, lalu unduh backup terbaru: `sudo rclone copy r2:bizgrow-backup/NAMA_BERKAS .`
4. Buka dan masukkan ke database. Ini hanya memakai alat standar, tanpa program bizgrow-backup:

   ```bash
   sudo gpg --batch --pinentry-mode loopback --passphrase-file /etc/bizgrow-backup.kunci \
     --decrypt NAMA_BERKAS | gunzip | sudo mysql NAMA_DATABASE
   ```

5. Buat lagi akun MySQL untuk aplikasi, perbarui `DATABASE_URL` di Vercel, lalu jalankan `pasang.sh` supaya backup berjalan lagi.

## Kalau muncul "GAGAL"

- **backup baru jauh lebih kecil dari sebelumnya**: ada kemungkinan data terhapus. Backup lama sengaja tidak dibuang. Periksa database dulu.
- **backup tidak bisa dipulihkan**, dengan pesan `SUPER privilege` atau `log_bin_trust_function_creators`: database berisi trigger atau prosedur. Berkas backup-nya tetap ada; pulihkan dengan akun admin lewat perintah `pulihkan`.
- **ruang disk**: kosongkan disk, atau turunkan `SIMPAN_HARIAN`, `SIMPAN_MINGGUAN`, `SIMPAN_BULANAN` di `/etc/bizgrow-backup.conf`.
