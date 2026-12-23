# Menjalankan Bizgrow di VPS

Web, API, dan realtime berjalan di Docker. **Database tidak ikut dibuat**: aplikasi memakai MySQL yang sudah ada.

```
Internet ──► Nginx :80/:443 ──┬──► app :3000      web + API (juga untuk aplikasi HP)
                              └──► socket :13337  realtime
             sertifikat                           HTTPS, dibuat dan diperpanjang sendiri

app ──► MySQL yang sudah ada (di VPS yang sama)
    ──► Redis Upstash
```

## Sebelum mulai

- Backup database sudah terpasang dan salinannya ada di luar VPS: [scripts/backup/README.md](scripts/backup/README.md).
- Domain (atau subdomain) yang DNS-nya mengarah ke IP VPS.
- Port 80 dan 443 kosong. Periksa dengan `sudo ss -ltnp '( sport = :80 or sport = :443 )'`. Kalau sudah dipakai web lain, bereskan dulu.
- RAM 4 GB. Saat jalan hanya butuh beberapa ratus MB, tetapi proses build perlu banyak. Kalau RAM-nya 2 GB, tambahkan swap 4 GB.
- Docker Compose versi 2.23 ke atas (`docker compose version`). Pasang dengan `curl -fsSL https://get.docker.com | sh`.

## Pasang

```bash
sudo mkdir -p /opt/bizgrow && sudo chown $USER /opt/bizgrow
git clone https://github.com/farn27/upstyle.git /opt/bizgrow
cd /opt/bizgrow/web

cp docker/env.contoh .env && chmod 600 .env
nano .env        # isi; ambil nilainya dari Vercel → Settings → Environment Variables

make prod
```

`make prod` membangun image, memeriksa `.env`, database, dan Redis, lalu menyalakan semuanya. Kalau pemeriksaannya gagal, tidak ada yang dinyalakan. Untuk memeriksa saja: `make cek`.

Yang paling penting di `.env`:

- **`ENCRYPTION_KEY` dan `AUTH_SECRET` harus sama persis dengan Vercel.** Kalau berbeda, data yang sudah dienkripsi tidak bisa dibaca.
- **`DATABASE_URL` memakai `host.docker.internal`**, bukan `localhost`, untuk MySQL di VPS yang sama.
- `EMAIL_SERTIFIKAT` diisi supaya HTTPS resmi terbit otomatis, biasanya dalam satu-dua menit. Prosesnya terlihat di `make logs-sertifikat`.

## Pindah dari Vercel tanpa mati

Vercel dan VPS boleh jalan bersamaan, karena keduanya memakai database yang sama.

1. Jalankan di VPS memakai domain baru. Vercel dibiarkan.
2. Coba di domain baru: login, tambah transaksi, unggah foto, pesanan kasir.
3. Tambahkan domain baru di layanan luar:

   | Layanan | Yang diisi |
   | --- | --- |
   | Google Cloud Console (login Google) | Redirect URI `https://DOMAIN/auth/callback/google` |
   | Midtrans | Notification URL `https://DOMAIN/api/payment/webhook` |
   | Inngest | App URL `https://DOMAIN/api/inngest` |
   | Webhook WhatsApp | `https://DOMAIN/api/webhook-wa` |

4. Ganti alamat server di aplikasi Android dan desktop, lalu rilis versi baru.
5. Matikan Vercel hanya setelah tidak ada lagi aplikasi lama yang memanggil alamat lamanya.

## Sehari-hari

| Perintah | Guna |
| --- | --- |
| `make update` | Ambil versi terbaru dan nyalakan |
| `make mundur` | Kembali ke versi sebelumnya kalau yang baru bermasalah |
| `make health` | Status |
| `make logs-app` | Catatan aplikasi (juga `logs-nginx`, `logs-socket`, `logs-sertifikat`) |
| `make stop` | Matikan. Data tidak hilang |

`make mundur` hanya mengembalikan aplikasi, bukan database. Perubahan tabel tidak dijalankan otomatis; backup dulu sebelum mengubahnya (`make db-backup`). Image lama menumpuk pelan-pelan; `docker image ls` menampilkannya.

## VPS baru dengan database kosong

Isi `MYSQL_ROOT_PASSWORD` dan `MYSQL_PASSWORD` di `.env`, pakai `DATABASE_URL=mysql://bizgrow:PASSWORD@mysql:3306/finance_engine_db`, lalu:

```bash
docker compose --profile mysql up -d mysql
```

Setelah itu pulihkan backup ke dalamnya, baru `make prod`. Database kosong tidak bisa dipakai langsung karena belum ada tabelnya.

## Kalau bermasalah

- **"MySQL tidak menerima sambungan"**: MySQL hanya mendengar `127.0.0.1`. Di `/etc/mysql/mysql.conf.d/mysqld.cnf`, `bind-address` harus mencakup alamat Docker.
- **"tidak dijawab. Kemungkinan tertahan firewall"**: izinkan jaringan Docker: `sudo ufw allow from 172.20.0.0/16 to any port 3306 proto tcp`
- **"user itu tidak boleh masuk dari container"**: user MySQL dibatasi ke `localhost`. Buat user untuk `'172.20.%'`.
- **Browser memperingatkan sertifikat**: lihat `make logs-sertifikat`. Biasanya DNS belum mengarah ke VPS atau port 80 tertutup.
- **502**: app sedang dinyalakan ulang atau mati. Lihat `make logs-app`.
- **Memakai Cloudflare (awan oranye)**: semua pengunjung terlihat dari alamat Cloudflare, sehingga batas permintaan terbagi bersama. Pakai mode "DNS only".

## Keamanan

- Firewall: buka hanya 22, 80, 443. **Port 3306 jangan terbuka untuk umum.** Selama Vercel masih dipakai, port itu terpaksa terbuka; tutup setelah pindah selesai.
- `.env` hanya bisa dibaca pemiliknya (`chmod 600`) dan tidak pernah masuk git.
- Kalau R2 dan Supabase tidak diatur, foto disimpan di volume `app_uploads` dan **tidak** ikut backup database.
