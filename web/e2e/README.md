# Tes di browser

Playwright membuka build produksi Bizgrow di Chromium lalu memakainya seperti pengguna: masuk, berjualan, berjualan tanpa internet, mencetak ke printer tiruan, dan mencetak label. Di GitHub, tes ini jalan otomatis setiap ada pull request (`.github/workflows/web.yml`).

## Menjalankan di komputer sendiri

Perlu MySQL 8 dan Redis yang menyala. Pakai database khusus tes, bukan database asli. Nama database wajib berakhiran `_ci` atau `_test`, dan konfigurasinya menolak nama lain.

```bash
export DATABASE_URL="mysql://root:sandi@127.0.0.1:3306/bizgrow_ci"
npx drizzle-kit push --force      # buat tabelnya
ADAPTER=node npm run build
npx playwright install chromium   # sekali saja
npm run e2e
```

Kalau Redis memakai port lain, isi `REDIS_PORT`. Kalau Chromium sudah terpasang sendiri, isi `CHROMIUM` dengan lokasinya dan lewati `playwright install`.

## Isi folder

- `kasir.e2e.js`: penjualan, penjualan offline, dan printer thermal.
- `halaman.e2e.js`: halaman terbuka tanpa galat, akses antar akun, label barcode, dan tur.
- `bantu.js`: akun, unit, produk contoh, dan printer tiruan.
- `redis-rest.mjs`: pengganti Upstash yang memakai Redis biasa.
