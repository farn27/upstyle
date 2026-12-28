# Pemantau Bizgrow (Uptime Kuma)

Uptime Kuma membuka Bizgrow tiap menit dan mengirim kabar ke Telegram, email, atau WhatsApp begitu web, database, atau Redis mati.

**Pasang di mesin lain, bukan di VPS database.** Boleh VPS kecil, komputer di rumah yang selalu menyala, atau Raspberry Pi. Kalau dipasang di VPS yang sama, pemantaunya ikut mati saat VPS mati.

Tidak punya mesin lain? Pakai layanan gratis seperti UptimeRobot atau Better Stack dengan alamat dan aturan yang sama di bawah.

## 1. Pasang

Butuh Docker.

```bash
mkdir -p ~/pantau && cd ~/pantau
curl -fsSLO https://raw.githubusercontent.com/farn27/upstyle/main/web/scripts/pantau/docker-compose.yml
docker compose up -d
```

Halamannya hanya bisa dibuka dari mesin itu sendiri. Dari laptop, buat terowongan dulu:

```bash
ssh -L 3001:127.0.0.1:3001 nama-user@alamat-mesin
```

Lalu buka <http://localhost:3001> dan langsung buat akun admin.

## 2. Tambah pemantau

| Nama | Jenis | Alamat | Selang | Coba ulang |
|---|---|---|---|---|
| Web + database + Redis | HTTP(s) | `https://bizgrows-ten.vercel.app/api/health` | 60 detik | 2 kali |
| Halaman depan | HTTP(s) | `https://bizgrows-ten.vercel.app/` | 300 detik | 2 kali |

`/api/health` membalas 503 kalau database atau Redis tidak bisa dihubungi, jadi satu pemantau sudah mencakup ketiganya. Isi balasannya menyebut bagian mana yang bermasalah.

Nyalakan **Certificate Expiry Notification** supaya diberi tahu sebelum sertifikat HTTPS habis.

## 3. Kabar ke Telegram

1. Di Telegram, buka **@BotFather**, kirim `/newbot`, lalu salin tokennya.
2. Kirim satu pesan ke bot baru itu.
3. Di Uptime Kuma: Settings → Notifications → Setup Notification → Telegram. Tempel token, tekan **Auto Get**, lalu **Test**.
4. Centang **Default enabled** supaya berlaku untuk semua pemantau.

## 4. Backup database

Backup malam punya pemantaunya sendiri lewat healthchecks.io. Caranya ada di `../backup/README.md`.
