/**
 * Konten Pusat Bantuan — satu sumber untuk halaman web /help dan aplikasi HP (lewat GET /api/app/help).
 *
 * Aturan menulis: jawab sesuai yang BENAR-BENAR ada di sistem, sebut nama menunya persis, dan katakan terus terang
 * kalau sesuatu belum otomatis. Fitur baru → tambah FAQ-nya di sini. Angka batas dijaga oleh tests/bantuan-app.test.js.
 */

export const KATEGORI_FAQ = {
	mulai: 'Mulai & Akun', unit: 'Unit & Cabang', pos: 'Kasir (POS)', produk: 'Produk & Stok', pengadaan: 'Pengadaan',
	finance: 'Keuangan', akuntansi: 'Akuntansi & Pajak', hr: 'SDM & Payroll', sales: 'Penjualan & CRM', marketing: 'Pemasaran',
	landing: 'Landing Page', analisis: 'Analisis Iklan', iklan: 'Pusat Iklan', ecommerce: 'Toko Online', cs: 'Layanan Pelanggan', ai: 'Asisten AI',
	hp: 'Aplikasi HP', langganan: 'Paket & Tagihan', sistem: 'Data & Keamanan'
};

/** Langkah bernomor. */
const L = (/** @type {string[]} */ ...s) => s.map((t, i) => `${i + 1}. ${t}`).join('\n');
/** Langkah untuk web lalu aplikasi HP. @param {string[]} web @param {string} hp @param {string} [catatan] */
const WH = (web, hp, catatan) => `Di web:\n${L(...web)}\n\nDi aplikasi HP: ${hp}${catatan ? `\n\n${catatan}` : ''}`;

/** @type {Record<keyof typeof KATEGORI_FAQ, [string, string][]>} */
const ISI = {
	mulai: [
		['Saya baru daftar. Apa yang harus dilakukan pertama kali?', L('Buat unit bisnis (nama, kategori, alamat, modal awal).', 'Cek Master Data → Bagan Akun (COA). Akun standar dibuat otomatis saat unit dibuat.', 'Tambahkan produk di menu Produk, atau impor dari Excel.', 'Buka kasir di menu POS, isi modal awal laci, lalu coba satu penjualan.', 'Lihat hasilnya di Dashboard dan Laporan.') + '\n\nBelum punya rencana usaha? Mulai dari Business Planning.'],
		['Bagaimana cara mendaftar akun?', 'Buka halaman Daftar, isi username, email, dan password minimal 8 karakter. Bisa juga memakai tombol Daftar dengan Google. Di aplikasi HP, username hanya boleh huruf, angka, dan garis bawah, minimal 3 karakter.'],
		['Lupa password, bagaimana meresetnya?', L('Di halaman login web, klik "Lupa password?".', 'Isi email yang terdaftar.', 'Buka email dari Bizgrow lalu klik tautannya. Tautan berlaku 1 jam.', 'Isi password baru minimal 8 karakter.') + '\n\nEmail tidak datang? Cek folder spam, dan pastikan emailnya sama dengan yang dipakai mendaftar.'],
		['Muncul "Akun ini terdaftar via Google". Apa maksudnya?', 'Akun itu dibuat dengan tombol Google, jadi tidak punya password. Masuk lagi dengan tombol "Masuk dengan Google" memakai akun Google yang sama.'],
		['Muncul "Terlalu banyak percobaan login". Kapan bisa mencoba lagi?', 'Login dibatasi 10 kali per 15 menit supaya password tidak bisa ditebak. Tunggu sesuai waktu yang tertulis, lalu coba lagi. Kalau lupa password, pakai "Lupa password?".'],
		['Bagaimana mengganti password, nama, email, atau foto profil?', WH(['Klik namamu di kanan atas, lalu buka Pengaturan.', 'Di tab Profil Akun, ubah nama, email, atau alamat foto, lalu simpan.', 'Untuk password, isi password lama dan password baru di bagian Keamanan Akun.'], 'buka Akun → Profil & keamanan.')],
		['Bagaimana mengaktifkan mode gelap?', WH(['Klik namamu di kanan atas, lalu buka Pengaturan.', 'Di tab Tampilan & Sistem, nyalakan Mode Gelap.'], 'buka Akun, lalu pilih Sistem, Terang, atau Gelap di bagian Tampilan.')],
		['Bagaimana cepat menemukan menu di web?', 'Tekan Ctrl + K (di Mac: Cmd + K), ketik nama fiturnya, misalnya "piutang", lalu tekan Enter. Menu fitur milik unit baru muncul setelah kamu membuka salah satu unit.'],
		['Apa itu Business Planning?', 'Panduan menyusun bisnis dalam 7 langkah: identitas, target pasar, nilai yang ditawarkan, pendapatan, modal dan biaya, channel, lalu konfirmasi.\n\nDi akhir, AI memeriksa kelayakan rencana (skor 0–100) dan membuat Business Canvas. Rencana itu bisa diterapkan menjadi unit baru atau ditambahkan ke unit yang ada: produk contoh, akun COA, karyawan template, supplier, dan pajak. Data lama tidak dihapus.'],
		['Apa yang perlu diperiksa setelah menerapkan Business Plan?', 'Produk, harga, karyawan, dan supplier yang dibuat adalah contoh. Ganti atau hapus dulu yang tidak sesuai sebelum dipakai berjualan, supaya laporan tidak bercampur dengan data contoh.']
	],
	unit: [
		['Bagaimana membuat unit bisnis atau cabang?', WH(['Tekan Ctrl + K lalu pilih "Daftarkan Unit Baru".', 'Untuk cabang, nyalakan pilihan cabang dan pilih unit induknya.', 'Isi nama, kategori, alamat, telepon, dan modal awal.', 'Simpan. Akun COA standar dan pengaturan kasir disusun otomatis sesuai kategori.'], 'buka Akun → Kelola unit → Unit baru.')],
		['Apa bedanya unit pusat dan cabang?', 'Cabang terhubung ke unit pusat dan kategorinya mengikuti pusat. Produk, stok, kasir, karyawan, dan laporan tiap unit tetap terpisah.'],
		['Bagaimana pindah ke unit lain?', 'Di web, buka menu Operasional lalu pilih unitnya. Di aplikasi HP, buka Akun → Ganti di kartu unit aktif. Data yang tampil selalu milik unit yang sedang dibuka.'],
		['Data saya hilang setelah masuk. Ke mana?', 'Biasanya unit yang terbuka berbeda. Cek nama unit di bagian atas halaman, lalu pindah ke unit yang benar. Pastikan juga kamu masuk dengan akun yang sama, karena akun Google dan akun email bisa saja berbeda.'],
		['Bagaimana mengubah nama, alamat, atau telepon bisnis?', 'Di web, buka unitnya lalu Pengaturan. Telepon, kategori, dan modal awal ada di Pengaturan akun → Unit Bisnis → Edit. Di aplikasi HP, buka Kelola unit → titik tiga → Ubah.'],
		['Bagaimana menghapus unit bisnis? Bisa dikembalikan?', 'Buka Pengaturan unit → Hapus Unit Bisnis, lalu ketik nama unitnya untuk konfirmasi. Semua transaksi, produk, dan karyawan unit itu terhapus permanen dan tidak bisa dikembalikan. Ekspor dulu datanya kalau masih diperlukan.']
	],
	pos: [
		['Bagaimana mencatat penjualan di kasir?', L('Buka POS dan pastikan shift sudah dibuka.', 'Pilih produk, cari namanya, atau pindai barcode.', 'Atur jumlah, pelanggan, jenis pesanan, dan diskon bila perlu.', 'Klik Bayar, pilih metode, lalu konfirmasi.', 'Cetak struk atau kirim lewat WhatsApp.') + '\n\nStok berkurang dan jurnalnya tercatat otomatis.'],
		['Bagaimana membuka dan menutup shift?', L('Saat mulai kerja, isi modal awal, yaitu uang tunai yang ada di laci.', 'Selama shift, catat uang yang ditambah atau diambil lewat Kas In/Out (di HP: Setor kas dan Tarik kas).', 'Saat selesai, klik Tutup Shift lalu isi jumlah uang tunai yang benar-benar dihitung.') + '\n\nSistem membandingkannya dengan modal + penjualan tunai + setoran − tarikan, lalu mencatat selisihnya.'],
		['Kenapa ada selisih kas saat tutup shift?', 'Penyebab yang paling sering: salah memberi kembalian, metode bayar salah pilih (QRIS tercatat tunai), atau uang laci diambil tanpa dicatat di Kas In/Out. Cocokkan dengan daftar transaksi shift itu di Laporan POS.'],
		['Metode bayar apa saja yang tersedia? Bisa dibagi dua?', 'Di web: Tunai, QRIS, dan Debit. Di aplikasi HP: Tunai, QRIS, dan Transfer. Satu penjualan bisa dibayar dengan beberapa metode lewat "Split Payment" atau "Bayar terpisah", misalnya sebagian tunai dan sebagian QRIS.'],
		['Apakah pembayaran QRIS di kasir dicek otomatis?', 'Tidak. Pilihan QRIS, Debit, dan Transfer hanya mencatat cara bayarnya. Cek dulu uangnya sudah masuk di aplikasi bank atau QRIS milikmu sebelum menekan konfirmasi.'],
		['Bagaimana memberi diskon atau memakai voucher?', 'Diskon: isi nilainya di kasir dalam rupiah atau persen. Kalau kolomnya tidak ada di web, nyalakan diskon manual di Kelola POS → Konfigurasi Fitur.\n\nVoucher: buat kodenya dulu di Kelola POS → Promo & Diskon, lalu ketik kodenya saat bayar dan klik Pakai.'],
		['Kenapa voucher ditolak di kasir?', 'Periksa empat hal: tanggalnya sudah mulai dan belum berakhir, kuotanya masih ada, belanjaannya mencapai minimal pembelian, dan vouchernya dibuat di unit yang sama.'],
		['Bagaimana menambahkan PPN di kasir?', L('Buat tarif di Master Data → Pengaturan Pajak, misalnya PPN 11%, dan jadikan default.', 'Saat bayar, aktifkan PPN.', 'Pilih harga sudah termasuk PPN atau PPN ditambahkan di atas harga.') + '\n\nPPN tercatat sebagai PPN Keluaran dan masuk rekap pajak.'],
		['Restoran saya memungut service charge dan PB1. Di mana mengaturnya?', 'Buka POS → Kelola POS → Konfigurasi Fitur, lalu isi service charge dan pajak restoran (PB1). Service bisa dibuat hanya untuk makan di tempat. PB1 tidak dikenakan bersamaan dengan PPN.'],
		['Bagaimana menunda pesanan lalu melanjutkannya?', 'Tunda pesanan dari kasir, lalu buka lagi lewat Pesanan Ditunda. Di aplikasi HP, pesanan yang ditunda tersimpan di HP itu saja, jadi tidak terlihat dari perangkat lain.'],
		['Bisa pesan dulu, bayar nanti (open bill)?', 'Bisa di web. Nyalakan "Pesan dulu, bayar nanti" di Kelola POS → Konfigurasi Fitur. Pesanan disimpan ke meja atau nama, bisa ditambah kapan saja, lalu dibayar di akhir.'],
		['Bagaimana memakai nomor meja dan denah?', 'Buka Kelola POS → Konfigurasi Fitur, nyalakan nomor meja, lalu isi jumlah meja tiap area. Meja bisa dipilih kasir saat jenis pesanannya makan di tempat.'],
		['Bagaimana mengirim pesanan ke dapur atau bar?', L('Di Kelola POS → Konfigurasi Fitur, nyalakan tiket pesanan ke layar dapur.', 'Buat stasiun, misalnya Dapur dan Bar, lalu tentukan kategori produk tiap stasiun.', 'Buka POS → Dapur di tablet atau layar dapur.', 'Ubah status pesanan sampai siap dan diantar.') + '\n\nDi aplikasi HP, isi No. antrean saat bayar supaya pesanan masuk ke Antrean & Dapur.'],
		['Bagaimana menyesuaikan kasir dengan jenis usaha saya?', 'Buka Kelola POS → Konfigurasi Fitur. Tersedia profil restoran, kafe, booth, toko roti, katering, retail, grosir, salon, klinik, bengkel, laundry, dan jasa.\n\nKamu juga bisa menceritakan usahamu, lalu AI menyusun usulannya. Usulan ditampilkan dulu dan baru berlaku setelah disimpan. Kolom khusus seperti plat nomor atau nama pasien juga bisa ditambahkan.'],
		['Kenapa produk tidak muncul di kasir?', 'Periksa ini:\n• Jenis produknya Barang Jadi. Bahan baku, kemasan, dan perlengkapan memang tidak dijual.\n• "Tampil di POS" menyala di Kelola POS → Produk POS.\n• Unit yang dibuka sudah benar.'],
		['Bagaimana memindai barcode di web?', 'Nyalakan pemindai barcode di Kelola POS → Konfigurasi Fitur → Pengaturan lanjutan. Pemindai memakai kamera, di HP maupun laptop. Izinkan kamera saat diminta. Kalau barcodenya rusak, ketik kodenya. Kode dicocokkan dengan barcode atau SKU produk.'],
		['Bagaimana melakukan retur penjualan?', WH(['Buka POS → Laporan.', 'Klik transaksinya untuk membuka detail.', 'Klik "Retur Transaksi".'], 'buka Kasir → titik tiga → Retur penjualan, lalu isi nomor order.', 'Retur di web mengembalikan seluruh transaksi. Stok kembali dan jurnal pengembaliannya dibuat otomatis.')],
		['Bagaimana mencetak struk?', 'Di web, struk dicetak lewat jendela cetak browser, atau langsung ke printer thermal bila printernya sudah disambungkan di halaman Kasir. Di jendela cetak, pilih printer thermal dan sesuaikan ukuran kertasnya. Di aplikasi HP, struk dicetak ke printer thermal Bluetooth 58 mm yang sudah dipasangkan di pengaturan Bluetooth HP.'],
		['Bagaimana menyambungkan printer thermal ke browser?', L('Buka halaman Kasir dengan Chrome atau Edge, lalu nyalakan printernya.', 'Tekan ikon printer di kanan atas.', 'Pilih sambungan Bluetooth atau USB, tekan Pilih printer, lalu pilih printernya.', 'Pilih lebar kertas 58 mm atau 80 mm, lalu tekan Tes cetak.') + '\n\nSetelah itu struk langsung keluar tanpa jendela cetak. Pengaturannya berlaku di perangkat itu saja. Setelah halaman dibuka ulang, printer Bluetooth kadang perlu dipilih lagi lewat tombol Cetak. iPhone, Safari, dan Firefox tidak mendukung cara ini, jadi struknya tetap memakai jendela cetak. Di Windows, printer USB biasanya hanya bisa dipakai lewat jendela cetak atau aplikasi desktop.'],
		['Bagaimana mencetak struk langsung dari aplikasi desktop?', L('Buka halaman Kasir di aplikasi desktop Bizgrow.', 'Tekan ikon printer di kanan atas.', 'Pilih printer yang terpasang di komputer, atau isi alamat IP printer Wi-Fi/LAN.', 'Pilih lebar kertas 58 mm atau 80 mm, lalu tekan Tes cetak.', 'Tekan Simpan. Setelah itu struk langsung tercetak tanpa jendela cetak, dan laci kas bisa ikut terbuka.')],
		['Internet mati, apakah kasir masih bisa dipakai?', 'Bisa. Lanjutkan saja di halaman Kasir: penjualan disimpan di perangkat itu dan dikirim otomatis saat internet kembali, tanpa tercatat dua kali. Halaman Kasir juga bisa dibuka lagi tanpa internet asal pernah dibuka saat online di browser yang sama. Di aplikasi desktop, tekan Buka kasir offline. Voucher, pesanan meja yang belum dibayar, dan halaman lain tetap butuh internet.'],
		['Bagaimana mengecek penjualan offline di browser?', 'Di atas halaman Kasir muncul tanda kuning berisi jumlah yang belum terkirim. Klik tanda itu untuk melihat daftarnya atau mengirim sekarang. Jangan menghapus data browser dan jangan memakai mode penyamaran selama masih ada yang menunggu. Penjualan lama terkirim setelah Kasir atau halaman Bizgrow lain dibuka saat online.'],
		['Bagaimana mengirim struk lewat WhatsApp?', 'Setelah pembayaran sukses di web, klik "Kirim WA". WhatsApp terbuka dengan isi struk yang sudah siap. Pilih kontaknya lalu kirim.'],
		['Kenapa staf tidak bisa berjualan sebelum shift dibuka?', 'Pengaturan "Wajib buka/tutup shift" sedang menyala supaya uang laci bisa dicocokkan. Buka shift dulu, atau matikan di Kelola POS → Konfigurasi Fitur → Pengaturan lanjutan.'],
		['Di mana melihat laporan penjualan kasir?', 'Di web, buka POS → Laporan untuk melihat penjualan 7 hari terakhir, rincian transaksi, dan ekspor PDF. Di aplikasi HP, buka Fitur → Laporan Kasir.']
	],
	produk: [
		['Bagaimana menambah produk?', WH(['Buka Produk → Tambah.', 'Isi nama, kategori, jenis barang, HPP (modal), harga jual, dan stok awal.', 'Isi Alert Minimum supaya muncul peringatan saat stok menipis.', 'Tambahkan foto bila ada, lalu Simpan Data.'], 'buka Fitur → Produk → tombol tambah.')],
		['Bagaimana mencetak label barcode dan harga?', L('Buka Produk → Label barcode.', 'Centang produknya dan isi jumlah labelnya. Jumlah sesuai stok mengisinya sekaligus.', 'Pilih ukuran label: stiker thermal atau kertas A4.', 'Tekan Cetak. Di jendela cetak, pilih skala 100% dan ukuran kertas yang sama dengan labelnya.') + '\n\nKalau printer struk sudah disambungkan di halaman Kasir, label juga bisa dicetak di printer itu.'],
		['Produk saya belum punya barcode. Bagaimana membuatnya?', 'Buka Produk → Label barcode, centang produknya, lalu tekan Buatkan barcode. Bizgrow membuat kode 13 angka khusus toko yang tidak bentrok dengan barcode pabrik. Produk yang sudah punya barcode atau SKU tidak diubah.'],
		['Apa bedanya jenis Barang Jadi, Bahan Baku, Kemasan, dan Perlengkapan?', 'Hanya Barang Jadi yang tampil di kasir, toko online, website, dan penawaran. Bahan Baku, Kemasan, dan Perlengkapan hanya dibeli lewat Pengadaan dan dipakai sendiri.'],
		['Bagaimana membuat varian seperti ukuran atau warna?', L('Saat menambah produk, klik Tambah Atribut, misalnya Ukuran.', 'Ketik nilainya satu per satu lalu tekan Enter: S, M, L.', 'Isi stok, HPP, dan harga tiap kombinasi. Pakai Isi Masal kalau nilainya sama.') + '\n\nDi aplikasi HP, buka detail produk lalu kelola variannya. Stok produk adalah jumlah stok semua varian.'],
		['Bagaimana mengimpor produk atau pelanggan dari Excel?', WH(['Tekan Ctrl + K lalu buka Impor Produk.', 'Pilih file .xlsx atau .csv.', 'Klik Upload.'], 'buka Fitur → Ekspor / Impor. Pelanggan juga bisa diimpor dari sini, dan isi file diperiksa dulu sebelum masuk.', 'Baris pertama harus judul kolom. Produk: nama, sku, kategori, harga_beli, harga_jual, stok, min_stok. Pelanggan: nama, telepon, email, perusahaan. Kolom nama wajib diisi. Di aplikasi HP batasnya 5 MB dan 2.000 baris.')],
		['Kenapa impor produk gagal?', 'Penyebab yang sering: judul kolom tidak di baris pertama, kolom nama kosong, atau formatnya .xls lama. Simpan ulang sebagai .xlsx. Tulis harga sebagai angka saja, misalnya 15000, tanpa "Rp" atau titik.'],
		['Bagaimana melakukan stok opname?', WH(['Tekan Ctrl + K lalu buka Stok Opname, atau lewat menu samping → Katalog Produk.', 'Isi stok fisik hasil hitungan dan catatannya.', 'Klik Simpan pada produk itu.'], 'buka Fitur → Stok Opname → Opname baru, isi hitungan beberapa produk sekaligus, lalu Selesaikan opname.', 'Stok sistem diganti dengan hitungan fisik dan selisihnya tercatat. Opname yang sudah selesai tidak bisa dibatalkan, jadi periksa dulu angkanya.')],
		['Bagaimana mencatat barang rusak atau stok yang berubah di luar penjualan?', 'Di web, buka Produk → Kelola Stok pada produknya, isi stok fisik yang baru, lalu pilih alasannya: barang masuk, barang keluar, rusak, retur, atau penyesuaian. Perubahannya masuk ke riwayat stok.'],
		['Di mana melihat riwayat keluar-masuk stok?', 'Di web, buka Produk → Log Mutasi untuk semua produk, atau Kelola Stok untuk satu produk. Di aplikasi HP, buka Fitur → Riwayat Stok.'],
		['Kapan sebuah produk dianggap stok menipis?', 'Saat stoknya sama dengan atau di bawah stok minimum produk itu. Batasnya bisa berbeda tiap produk dan diatur di form produk. Daftarnya tampil di Dashboard dan di Pengadaan → Saran Restock.'],
		['Bagaimana mengatur harga jual, margin, dan harga grosir?', 'Buka Produk → Pricing. Isi HPP, pilih Markup atau Margin, lalu tambahkan biaya dan PPN bila perlu. Harga akhir, laba, dan harga terendah yang aman langsung terlihat. Harga varian, harga bertingkat, dan diskon juga ada di halaman ini.'],
		['Apa bedanya markup dan margin?', 'Markup dihitung dari modal, margin dihitung dari harga jual. Contoh: modal Rp10.000 dijual Rp15.000 berarti markup 50%, tetapi marginnya 33%.'],
		['Bagaimana mengubah banyak produk sekaligus?', 'Di web, centang beberapa produk di daftar Produk, lalu ubah statusnya atau hapus ke Sampah. Di aplikasi HP, buka Fitur → Operasi Massal untuk menaikkan harga dalam persen, mengganti kategori, status, atau mengarsipkan. Perubahan massal di HP bisa dibatalkan.'],
		['Produk terhapus tidak sengaja. Bisa dikembalikan?', 'Bisa. Produk yang dihapus masuk ke Sampah. Di web, tekan Ctrl + K, buka Sampah Produk, lalu klik Restore. Di aplikasi HP, buka Fitur → Sampah Produk.'],
		['Ketentuan foto produk seperti apa?', 'Pakai gambar JPG, PNG, atau WebP, paling besar 5 MB. Foto persegi dengan latar terang paling rapi di kasir dan toko online.'],
		['Bagaimana membuat dan menghapus kategori produk?', 'Di web, buka Produk → Kategori. Di aplikasi HP, buka Fitur → Kategori Produk. Kategori dipakai untuk menyaring produk di kasir dan toko online, juga untuk membagi pesanan ke stasiun dapur.']
	],
	pengadaan: [
		['Bagaimana alur membeli barang dari supplier?', L('Tambahkan supplier di Pengadaan → Supplier.', 'Buat Purchase Order (PO). PO tersimpan sebagai Draft.', 'Klik Kirim ke Supplier. Statusnya menjadi Dipesan.', 'Saat barang datang, klik Terima Barang. Stok bertambah.', 'Klik Catat Tagihan sesuai faktur supplier. Hutang tercatat.', 'Klik Bayar saat melunasi.')],
		['Barang datang sebagian. Bagaimana mencatatnya?', 'Klik Terima Barang di detail PO lalu isi jumlah yang benar-benar datang. Statusnya menjadi Diterima Sebagian dan sisanya bisa diterima nanti. Kalau sisanya tidak akan dikirim, klik Tutup PO.'],
		['Apakah tombol "Kirim ke Supplier" langsung mengirim pesan?', 'Tidak. Tombol itu menandai PO sudah dipesan. Cetak atau simpan PO sebagai PDF lewat tombol Cetak, lalu kirim sendiri lewat WhatsApp atau email.'],
		['Bagaimana mengembalikan barang ke supplier?', 'Buka detail PO, klik Retur, isi jumlah dan alasannya. Stok berkurang. Kalau barangnya sudah ditagih, sisa hutang PO itu ikut terpotong.'],
		['Bagaimana memesan ulang barang yang menipis dengan cepat?', 'Buka Pengadaan → Saran Restock. Centang produk yang mau dipesan, atur jumlahnya, lalu klik Buat PO. Barang yang sedang dipesan ikut ditampilkan supaya tidak dobel.'],
		['Kenapa stok belum bertambah setelah membuat PO?', 'Stok baru bertambah saat barang diterima, bukan saat PO dibuat atau dikirim. Buka detail PO lalu klik Terima Barang.'],
		['Kapan hutang ke supplier muncul?', 'Saat kamu klik Catat Tagihan di detail PO. Setelah itu tagihannya tampil di Pengadaan → Tagihan Pembelian dan di menu Hutang (AP).'],
		['Di mana melihat total pembelian per supplier?', 'Buka Pengadaan → Laporan Pembelian lalu pilih rentang tanggal. Totalnya tampil per supplier dan per produk, dihitung dari tagihan supplier.']
	],
	finance: [
		['Bagaimana mencatat pemasukan atau pengeluaran?', WH(['Di Dashboard unit, klik Tambah Transaksi.', 'Pilih Masuk atau Keluar, lalu metode bayarnya.', 'Pilih akun COA, isi nominal dan keterangan.', 'Klik Simpan & Catat Jurnal.'], 'buka Fitur → Catat Transaksi. Bisa juga cukup mengetik "jual kopi 3 cup" lalu tekan Proses AI.')],
		['Bagaimana mengubah transaksi yang salah?', 'Transaksi yang sudah tersimpan tidak bisa diedit. Hapus lewat Riwayat Transaksi, lalu catat ulang yang benar. Saat dihapus, jurnalnya ikut terhapus dan stok penjualannya dikembalikan.'],
		['Kenapa transaksi tidak bisa ditambah atau dihapus?', 'Kalau pesannya menyebut periode sudah ditutup buku, tanggal transaksi itu berada di periode yang terkunci. Kalau pesannya tentang COA, buat dulu akun standar di Master Data → Bagan Akun (COA).'],
		['Di mana melihat dan mengunduh riwayat transaksi?', 'Di Dashboard unit, klik Lihat Detail di bagian Transaksi. Saring menurut tanggal, bulan, jenis, atau kategori, lalu unduh sebagai PDF atau XLSX.'],
		['Bagaimana membuat tagihan untuk pelanggan (piutang)?', L('Tambahkan pelanggan di Master Data → Kontak AR/AP.', 'Buka Piutang (AR) → Buat Invoice Baru.', 'Pilih pelanggan, tanggal, jatuh tempo, dan nominal.', 'Cetak atau simpan sebagai PDF untuk dikirim.', 'Saat dibayar, pilih invoicenya lalu klik Terima Dana.')],
		['Pelanggan membayar dengan cara dicicil. Bagaimana mencatatnya?', 'Setiap kali ada pembayaran, klik Terima Dana lalu ubah nominalnya sesuai yang diterima. Statusnya menjadi Sebagian sampai sisanya nol. Cara yang sama berlaku untuk Bayar Hutang ke supplier.'],
		['Bagaimana mencatat dan membayar hutang ke supplier?', 'Buka Hutang (AP) → Catat Tagihan Baru. Saat membayar, pilih tagihannya, klik Bayar Hutang, isi nominal, dan pilih akun kas atau bank. Tagihan dari Pengadaan masuk ke sini otomatis.'],
		['Apa arti status OVERDUE?', 'Tanggal jatuh temponya sudah lewat dan tagihannya belum lunas. Tagihan yang perlu ditindaklanjuti juga tampil di Dashboard unit.'],
		['Apakah pelanggan otomatis ditagih saat jatuh tempo?', 'Belum. Sistem menampilkan peringatannya kepadamu, tetapi penagihan ke pelanggan tetap kamu kirim sendiri.'],
		['Bagaimana membaca laporan laba rugi?', 'Laba kotor = pendapatan − harga pokok (HPP). Laba bersih = laba kotor − beban operasional. Buka Laporan → Laba Rugi Formal lalu pilih bulan dan tahun. HPP hanya benar kalau modal tiap produk sudah diisi.'],
		['Kenapa saldo kas berbeda dengan laba?', 'Keduanya memang tidak sama. Penjualan yang belum dibayar menambah laba tetapi belum menambah kas. Membeli stok atau membayar hutang mengurangi kas tetapi belum tentu mengurangi laba.'],
		['Bagaimana membuat ringkasan keuangan untuk WhatsApp?', WH(['Tekan Ctrl + K lalu buka AI Financial Advisor.', 'Di bagian Laporan WA, pilih hari ini, kemarin, minggu ini, atau bulan ini.', 'Klik Copy lalu tempel di WhatsApp.'], 'buka Fitur → Laporan WA, lalu Bagikan via WA.', 'Laporan ini tidak terkirim sendiri. Kamu yang memilih kapan dan ke siapa dikirim.')],
		['Bagaimana membuat anggaran dan memantau pemakaiannya?', 'Buka Master Data → Budgeting & Anggaran. Pilih akun, bulan atau tahunan, lalu nominalnya. Halaman ini menunjukkan realisasi, sisa, dan tanda OVER LIMIT kalau sudah lewat. Pengeluaran yang melebihi anggaran tetap bisa dicatat.']
	],
	akuntansi: [
		['Apa itu COA dan kenapa wajib ada?', 'COA (bagan akun) adalah daftar akun seperti Kas, Bank, Pendapatan, dan Beban. Setiap transaksi dimasukkan ke akun tertentu, dan dari sanalah laba rugi serta neraca dihitung. Tanpa COA, transaksi tidak bisa dijurnal.'],
		['Bagaimana membuat COA?', 'Buka Master Data → Bagan Akun (COA) → Buat COA Standard, lalu pilih jenis usahamu atau minta AI menyusunnya. Akun tambahan bisa dibuat lewat Tambah Akun Baru.'],
		['Apakah saya harus paham debit dan kredit?', 'Tidak untuk pemakaian sehari-hari. Penjualan kasir, transaksi, pembelian, piutang, dan hutang dijurnal otomatis. Debit dan kredit hanya perlu kamu isi saat membuat jurnal manual.'],
		['Kapan perlu membuat jurnal manual?', 'Untuk hal di luar transaksi biasa, misalnya penyusutan aset, saldo awal, atau koreksi. Buka Jurnal Umum → Buat Jurnal Manual. Total debit harus sama dengan total kredit.'],
		['Apa bedanya Jurnal Umum dan Buku Besar?', 'Jurnal Umum berisi semua catatan menurut urutan waktu. Buku Besar mengelompokkannya per akun, lengkap dengan saldo awal, mutasi, dan saldo akhir. Pakai Buku Besar untuk menelusuri kenapa saldo satu akun berubah.'],
		['Kenapa Neraca tidak seimbang?', L('Lihat nilai selisih di bagian bawah Laporan → Neraca.', 'Buka Jurnal Umum dan cari jurnal manual yang total debit dan kreditnya berbeda.', 'Periksa tipe akun di COA. Akun beban yang diberi tipe aset akan membuat neraca keliru.', 'Hapus lalu buat ulang transaksi yang akunnya salah.')],
		['Bagaimana mencatat aset tetap dan penyusutannya?', 'Buka Master Data → Aset Tetap → Tambah Aset. Isi nilai perolehan, nilai sisa, umur ekonomis, dan metode (Garis Lurus atau Saldo Menurun). Nilai buku dihitung otomatis dari tanggal perolehan.\n\nAngka ini perkiraan untuk daftar aset. Kalau penyusutannya mau masuk laba rugi, catat lewat jurnal manual.'],
		['Bagaimana melakukan tutup buku?', L('Pastikan semua transaksi, gaji, piutang, dan hutang periode itu sudah tercatat.', 'Buka Master Data → Tutup Buku → Kunci Periode Baru.', 'Isi tanggal awal, tanggal akhir, dan catatan.', 'Klik Kunci Sekarang.') + '\n\nSetelah itu transaksi pada rentang tanggal tersebut tidak bisa ditambah atau dihapus, oleh pemilik sekalipun.'],
		['Periode yang sudah ditutup bisa dibuka lagi?', 'Bisa lewat aplikasi HP: Fitur → Tutup Buku, pilih periodenya, lalu Buka kembali. Setelah koreksi selesai, tutup lagi periodenya. Di web, tombol ini belum tersedia.'],
		['Bagaimana mengatur tarif pajak?', 'Buka Master Data → Pengaturan Pajak → Tambah Pajak. Isi nama, tipe (PPN, PPh, atau lainnya), dan persentasenya. Tarif PPN yang dijadikan default dipakai oleh kasir.'],
		['Di mana melihat PPN yang harus disetor?', 'Di aplikasi HP, buka Fitur → Pajak. Tampil rekap PPN Keluaran, PPN Masukan, dan selisihnya per bulan. Pakai sebagai bahan hitung; pelaporan dan pembayaran pajaknya tetap lewat sistem resmi DJP.']
	],
	hr: [
		['Bagaimana menambah karyawan?', WH(['Buka SDM / HR → Tambah Anggota Tim.', 'Isi identitas, jabatan, peran akses, gaji pokok, dan rekening.', 'Isi email serta Password Portal kalau karyawan perlu login.', 'Simpan.'], 'buka Fitur → Karyawan → Karyawan Baru.')],
		['Bagaimana staf masuk ke sistem?', L('Buka Pengaturan unit → Portal Staff, lalu klik Buat Link Portal (di HP: Kelola unit → titik tiga → Portal staff).', 'Bagikan tautan /portal/… ke karyawan.', 'Karyawan masuk dengan email kerja dan password yang kamu buat di data karyawan.') + '\n\nJangan berikan password akun pemilik kepada staf.'],
		['Apa saja yang bisa dilihat staf?', 'Tergantung peran aksesnya. Kasir diarahkan ke kasir, gudang ke stok, keuangan ke transaksi, dan seterusnya. Staf hanya bisa membuka unit tempat mereka terdaftar.'],
		['Tautan portal staf bocor. Apa yang harus dilakukan?', 'Buat ulang tautannya di Pengaturan unit → Generate Link Baru. Tautan lama langsung mati. Staf tetap memakai email dan password yang sama.'],
		['Bagaimana mengganti password atau PIN karyawan?', 'Di web, buka SDM / HR → Kelola Profil pada karyawannya → Akses Portal & PIN Kasir. Isi password baru (minimal 6 karakter) atau PIN baru (4–6 angka). PIN lama tidak bisa dilihat lagi, hanya bisa diganti.'],
		['PIN karyawan dipakai untuk apa?', 'Untuk konfirmasi absensi di aplikasi HP dan untuk otorisasi di kasir kalau "PIN untuk void/retur" dinyalakan di Kelola POS → Konfigurasi Fitur.'],
		['Karyawan berhenti. Bagaimana menutup aksesnya?', 'Ubah status karyawan menjadi tidak aktif. Portal menolak karyawan yang tidak aktif, dan namanya tidak ikut payroll berikutnya. Riwayat absensi dan gajinya tetap ada.'],
		['Bagaimana mencatat absensi?', WH(['Tekan Ctrl + K lalu buka Absensi.', 'Pilih karyawan.', 'Klik tombol check-in/out. Klik pertama mencatat masuk, klik berikutnya mencatat pulang.'], 'buka Fitur → Absensi, pilih karyawan, tekan Check In atau Check Out, lalu isi PIN.')],
		['Bagaimana memproses gaji bulanan?', WH(['Tekan Ctrl + K lalu buka Payroll.', 'Klik Generate Payroll Bulan Ini.', 'Periksa daftarnya.', 'Setelah gaji ditransfer, klik Tandai Semua Lunas.'], 'buka Fitur → Penggajian. Di sini tunjangan dan potongan tiap karyawan bisa diisi.', 'Payroll satu bulan hanya bisa dibuat satu kali di web dan memakai gaji pokok. Saat ditandai lunas, gajinya dicatat sebagai pengeluaran. Sistem tidak mentransfer uang.')],
		['Bagaimana menambahkan tunjangan, BPJS, atau potongan?', 'Buka profil karyawan → Komponen gaji, lalu tambahkan tunjangan atau potongan beserta nominalnya. Nominal BPJS diisi sendiri. Di aplikasi HP, tunjangan dan potongan juga bisa diisi saat memproses payroll.'],
		['Bagaimana mencetak atau mengirim slip gaji?', 'Di web, klik Slip pada karyawannya. Di aplikasi HP, buka Penggajian lalu tekan Slip gaji. Simpan sebagai PDF kemudian kirim sendiri. Pengiriman slip otomatis lewat WhatsApp belum tersedia.'],
		['Bagaimana mencatat cuti dan lembur?', 'Di aplikasi HP, buka Fitur → Cuti → Catat pengajuan, pilih karyawan, jenis, dan tanggalnya, lalu setujui atau tolak. Yang masih menunggu juga tampil di dasbor SDM / HR di web.'],
		['Bagaimana mengurus reimbursement dan pinjaman karyawan?', 'Di web, buka SDM / HR → Pengawasan Reimbursement & Pinjaman. Di aplikasi HP, buka Fitur → Persetujuan → Ajukan. Isi karyawan, nominal, dan keterangannya, lalu setujui atau tolak.']
	],
	sales: [
		['Apa itu CRM dan kapan dipakai?', 'CRM menyimpan calon pelanggan dan pelanggan beserta riwayat hubungannya: kontak, deal, aktivitas, dan tugas. Cocok untuk penjualan yang butuh tindak lanjut, misalnya proyek, grosir, atau katering.'],
		['Bagaimana memakai pipeline penjualan?', L('Tambahkan kontak di CRM → Kontak.', 'Buka Pipeline lalu Tambah Deal, isi nama dan nilai potensinya.', 'Pindahkan kartu sesuai tahapnya, dari prospek sampai menang.', 'Catat telepon atau pertemuan di Aktivitas.')],
		['Bagaimana mencatat tugas tindak lanjut pelanggan?', 'Di aplikasi HP, buka Fitur → Tugas. Di web, tugas yang masih terbuka tampil di dasbor CRM.'],
		['Bagaimana membuat penawaran harga lalu menjadi sales order?', L('Buka Penawaran → Buat Penawaran, pilih pelanggan, produk, dan masa berlakunya.', 'Klik Kirim untuk menandai penawaran sudah dikirim.', 'Klik Terima saat pelanggan setuju.', 'Klik Jadikan sales order.') + '\n\nSatu penawaran hanya bisa diubah menjadi sales order satu kali.'],
		['Apakah sales order mengurangi stok dan masuk pembukuan?', 'Belum otomatis. Sales order dipakai untuk memantau pesanan sampai selesai. Untuk pembukuannya, catat penjualannya di kasir atau transaksi, atau buat invoice di Piutang (AR) kalau dibayar nanti.'],
		['Bagaimana mengatur target dan komisi sales?', 'Buka Penjualan → Target & Komisi. Isi ID user sales, target, dan persen komisinya. Pencapaian bulan itu tampil di bawahnya. Komisi tidak otomatis masuk payroll.'],
		['Apa bedanya kontak CRM, pelanggan POS, dan kontak akuntansi?', 'Kontak CRM untuk calon pelanggan yang ditindaklanjuti. Pelanggan POS dipilih kasir saat transaksi. Kontak akuntansi (Master Data → Kontak AR/AP) dipakai untuk piutang dan hutang.']
	],
	marketing: [
		['Bagaimana membuat voucher?', 'Buka Pemasaran → Voucher & Diskon atau Kelola POS → Promo & Diskon. Isi kode, tipe diskon (persen atau nominal), kuota, minimal pembelian, dan masa berlakunya. Kuota 0 berarti tanpa batas.'],
		['Apakah kampanye email dan WhatsApp terkirim otomatis?', 'Belum. Menu Kampanye dipakai untuk menyusun isi, anggaran, dan status kampanye. Pengiriman pesannya tetap kamu lakukan sendiri lewat WhatsApp atau layanan email.'],
		['Bagaimana mencatat biaya iklan?', 'Buka Pemasaran → Kampanye & Iklan → Catat Iklan. Isi platform, biaya, tanggal, klik, dan konversi. Kalau iklannya mengarah ke landing page, isi juga biayanya di Analisis supaya bisa dibandingkan dengan omzetnya.'],
		['Dari mana data leads berasal?', 'Dari formulir di landing page. Setiap pengunjung yang mengirim formulir masuk ke Pemasaran → Leads.'],
		['Bagaimana memasukkan lead ke CRM?', 'Buka Leads lalu klik "Transfer ke CRM" (di HP: Jadikan kontak CRM). Lead menjadi kontak CRM di tahap awal dan diberi tanda sudah dipindahkan.'],
		['Apakah perencana media sosial langsung memposting?', 'Belum. Menu Media Sosial (di HP: Sosial Media) menyimpan rencana posting, caption, dan jadwalnya. AI bisa membantu menulis caption. Saat waktunya tiba, salin lalu posting sendiri di Instagram, Facebook, atau platform lain.']
	],
	landing: [
		['Apa bedanya landing page, website, dan toko online?', '• Landing page: satu halaman promosi untuk iklan atau bio, desainnya bebas. Alamatnya /w/lp/….\n• Website: katalog sederhana, pembeli memesan lewat WhatsApp. Alamatnya /w/….\n• Toko online: ada keranjang dan checkout, pesanannya masuk ke Pesanan Online. Alamatnya /store/….'],
		['Bagaimana membuat landing page?', L('Buka E-Commerce → Landing Page → Buat halaman.', 'Pilih template, atau ceritakan usahamu dan biarkan AI membuatnya.', 'Klik dua kali pada teks atau foto untuk menggantinya.', 'Periksa tampilan HP dan komputer.', 'Klik Terbitkan, lalu salin tautannya.')],
		['Bisa membuat landing page dari HP?', 'Bisa. Di aplikasi HP, buka Fitur → Landing Page untuk memilih template, mengganti judul dan alamat, serta menyalin tautan. Ubah desain membuka editor di browser. Untuk mengatur tata letak, layar komputer lebih nyaman.'],
		['Kenapa perubahan belum terlihat oleh pengunjung?', 'Perubahan tersimpan sebagai draf sampai kamu klik Terbitkan. Kalau labelnya "Draf tersimpan, belum terbit", pengunjung masih melihat versi sebelumnya.'],
		['Bagaimana membatalkan perubahan atau kembali ke versi lama?', 'Tekan Ctrl + Z untuk membatalkan langkah terakhir. Untuk kembali lebih jauh, buka riwayat versi di editor. Versi disimpan setiap kali terbit dan berkala saat kamu mengedit.'],
		['Bagaimana meminta AI mengubah halaman?', 'Buka panel Asisten di editor, lalu ketik atau ucapkan perintahnya, misalnya "ganti warnanya jadi krem dan judulnya lebih besar". Klik satu bagian dulu kalau hanya bagian itu yang mau diubah. Semua perubahan AI bisa dibatalkan.'],
		['Berapa kali AI landing page bisa dipakai per hari?', 'Paket Free: 5 kali membuat halaman dan 25 kali mengubah. Pro: 30 dan 150. Enterprise: 100 dan 500. Jatahnya terisi lagi setiap hari.'],
		['Bagaimana menambahkan animasi?', 'Buka panel Animasi di editor. Pilih gaya gerak untuk seluruh halaman, atau klik satu section dan atur waktunya di garis waktu. Klik Putar halaman untuk melihat hasilnya. Pengunjung yang mematikan animasi di perangkatnya tetap melihat isi yang lengkap.'],
		['Dari mana foto untuk landing page?', 'Unggah foto sendiri (paling besar 5 MB) atau cari foto gratis langsung dari editor. Foto asli usahamu hampir selalu lebih meyakinkan daripada foto umum.'],
		['Bagaimana menampilkan produk dan harga saya?', 'Pakai blok Produk. Nama, foto, dan harganya diambil dari menu Produk, jadi ikut berubah saat harganya kamu ubah.'],
		['Bagaimana memasang Meta Pixel, Google, atau TikTok Pixel?', 'Di editor, buka pengaturan halaman → Pelacak iklan, lalu tempel ID-nya. Kunjungan, klik WhatsApp, dan formulir terkirim dilaporkan otomatis. ID yang formatnya salah tidak disimpan.'],
		['Apa yang terjadi kalau alamat halaman diganti?', 'Tautan lama tidak bisa dibuka lagi. Perbarui juga tautan di iklan dan bio. Kalau iklannya sedang berjalan, lebih aman alamatnya tidak diganti.'],
		['Bagaimana menutup halaman tanpa menghapusnya?', 'Buka jendela terbit di editor lalu pilih Sembunyikan. Pengunjung tidak bisa membukanya lagi, tetapi desainnya tetap tersimpan dan bisa diterbitkan ulang. Hapus bersifat permanen.'],
		['Pintasan apa saja yang ada di editor?', 'Ctrl+Z / Ctrl+Y batal dan ulangi\nCtrl+C / Ctrl+V salin dan tempel, juga antarhalaman\nCtrl+D gandakan\nCtrl+Alt+C / V salin dan tempel gaya\nPanah atas/bawah pindah urutan\nDelete hapus\nEsc pilih induknya\nCtrl+S simpan\nCtrl+gulir perbesar kanvas']
	],
	analisis: [
		['Apa saja yang bisa dilihat di Analisis?', 'Kunjungan, klik WhatsApp, formulir, pesanan, omzet, hasil tiap iklan, seberapa jauh halaman dibaca, jam dan hari ramai, serta jenis perangkat. Buka E-Commerce → Analisis Iklan. Halaman ini tersedia di web.'],
		['Bagaimana mengetahui iklan mana yang menghasilkan penjualan?', L('Di Analisis, buat tautan berbeda untuk tiap iklan.', 'Pasang tautan itu di iklannya.', 'Isi biaya iklan dengan nama promo yang sama.', 'Bandingkan biaya dan omzetnya di tabel hasil per iklan.')],
		['Kenapa kunjungan saya sendiri tidak terhitung?', 'Kunjunganmu saat sedang login memang tidak dihitung supaya angkanya tidak menipu. Untuk mencoba, buka halamannya di jendela penyamaran.'],
		['Apa itu kode di akhir pesan WhatsApp pelanggan?', 'Contohnya "Kode: K7F3QX". Kode itu menunjukkan dari iklan mana pelanggan datang. Saat orangnya membeli, masukkan kodenya di Analisis → Penjualan WhatsApp supaya omzetnya terhitung untuk iklan tersebut.'],
		['Apakah biaya iklan dan penjualan WhatsApp di Analisis masuk pembukuan?', 'Tidak. Catatan itu hanya untuk analisis: tidak menambah transaksi keuangan dan tidak mengurangi stok. Penjualannya tetap perlu dicatat di kasir atau transaksi.'],
		['Kenapa angkanya berbeda dengan Meta Ads atau Google Ads?', 'Cara hitungnya berbeda. Bizgrow menghitung orang yang benar-benar membuka halaman, tidak menghitung robot, dan memberi pesanan ke iklan terakhir yang membawanya, paling lama 30 hari sebelum memesan. Platform iklan punya aturan sendiri.'],
		['Apakah data pengunjung aman?', 'Yang disimpan hanya asal, jenis perangkat, dan apa yang ditekan. Nama dan alamat IP pengunjung tidak disimpan. Data kunjungan dihapus setelah 13 bulan.']
	],
	iklan: [
		['Apa itu Pusat Iklan?', 'Tempat membuat materi iklan, mengendalikan iklan Meta, TikTok, dan Google, serta melihat laba tiap iklan setelah dikurangi modal barang. Buka E-Commerce → pilih unit → Pusat Iklan. Tersedia di web.'],
		['Bagaimana menghubungkan akun iklan Meta, TikTok, atau Google?', L('Buka Pusat Iklan → Koneksi, lalu tekan Hubungkan.', 'Login dan setujui izinnya di halaman resmi platformnya.', 'Pilih akun iklan yang dipakai. Akunnya harus memakai rupiah.', 'Data 90 hari terakhir ditarik, lalu diperbarui tiap jam.') + '\n\nKalau tertulis belum diaktifkan di server, pengelola aplikasi perlu mendaftarkan aplikasinya ke platform itu dulu. Sementara itu, laporan CSV dari pengelola iklan bisa diunggah di halaman yang sama.'],
		['Bagaimana laba iklan dihitung?', 'Omzet pesanan lunas yang datang dari iklan, dikurangi harga beli barangnya, dikurangi biaya iklan. Gaji dan sewa belum dikurangkan. Harga beli produk harus terisi supaya labanya benar.'],
		['Kenapa iklan saya tertulis "Belum pasti" atau "Belum terlacak"?', '• Belum pasti: pesanannya masih terlalu sedikit untuk membedakan hasil iklan dari kebetulan. Tunggu datanya bertambah.\n• Belum terlacak: klik iklannya banyak, tetapi hampir tidak ada kunjungan yang tercatat. Biasanya tautan di iklannya belum memakai kode promo dari Bizgrow.'],
		['Apakah Bizgrow bisa menghabiskan uang iklan saya tanpa izin?', 'Tidak. Mengaktifkan iklan dan menaikkan anggaran dikunci sampai kamu menetapkan batas anggaran harian, dan total iklan aktif yang diatur dari Bizgrow tidak bisa melewatinya. Autopilot hanya memberi saran sampai kamu mengizinkannya bertindak sendiri. Semua perubahan tercatat di Riwayat. Perubahan yang dibuat langsung di Meta, TikTok, atau Google tetap berada di luar kendali Bizgrow.'],
		['Apa yang dikerjakan Autopilot?', '• Menjeda iklan saat stok produknya hampir habis.\n• Menjeda iklan yang jelas rugi.\n• Menaikkan anggaran iklan yang untung, sedikit demi sedikit.\n• Memberi tahu saat materi iklannya mulai membosankan.\n\nMengaktifkan kembali iklan selalu menunggu persetujuanmu. Atur di Pusat Iklan → Pengaman dan Autopilot.'],
		['Bagaimana membuat iklan otomatis dari satu foto produk?', L('Buka Pusat Iklan → Studio → Buat otomatis.', 'Unggah satu foto produk. Harga, promo, dan kelebihannya boleh diisi supaya tulisannya lebih kuat.', 'Tekan Buatkan iklannya.', 'Periksa hasilnya, lalu simpan ke Pustaka atau unduh.') + '\n\nHasilnya video bergerak dengan musik, beberapa poster, dan teks iklan. Produkmu dipisahkan dari latar fotonya, jadi pakai foto satu produk yang terang dan tidak terpotong. Gaya, warna, musik, ukuran, dan tulisannya bisa diganti sebelum diunduh. Hanya foto dan klip AI yang memakai jatah bulanan. Selalu cocokkan hasil AI dengan barang aslinya.'],
		['Bagaimana membuat foto dan video iklan?', L('Buka Pusat Iklan → Studio.', 'Pilih foto dari perangkat, produk toko, atau Pustaka.', 'Pilih tata letak, warna, dan ukuran, lalu isi tulisannya.', 'Simpan ke Pustaka atau unduh.') + '\n\nDi tab Video iklan ada dua cara: Iklan bergerak dari satu foto, atau rangkaian beberapa foto. Keduanya diproses di perangkatmu. Musik bawaannya bebas hak cipta. Pakai Chrome atau Edge terbaru supaya hasilnya MP4.'],
		['Berapa kali foto dan video AI bisa dipakai per bulan?', 'Paket Free: 3 foto dan 0 video. Pro: 30 foto dan 3 video. Enterprise: 100 foto dan 10 video. Yang gagal dibuat tidak mengurangi jatah. Studio biasa, tanpa AI, tidak dibatasi. Video AI hanya tersedia bila diaktifkan pengelola aplikasi.'],
		['Apakah Pusat Iklan menjamin omzet naik?', 'Tidak ada yang bisa menjamin itu. Yang dibantu adalah menghentikan iklan yang rugi lebih cepat, memusatkan anggaran ke yang terbukti untung, dan membuat materi iklan yang lebih baik.']
	],
	ecommerce: [
		['Bagaimana membuka toko online?', L('Buka E-Commerce lalu pilih unit.', 'Di Pengaturan Toko, isi nama toko, alamat (slug), dan deskripsi.', 'Aktifkan Status Toko, lalu simpan.', 'Klik Kunjungi Toko untuk melihat hasil dan menyalin alamatnya.')],
		['Produk mana yang tampil di toko online?', 'Semua produk berjenis Barang Jadi dengan status Active. Untuk menyembunyikan produk, ubah statusnya menjadi Draft. Produk yang stoknya kosong diberi tanda Habis.'],
		['Apa yang terjadi setelah pembeli checkout?', 'Pesanannya masuk ke Pesanan Online dengan status Belum Bayar. Hubungi pembeli lewat WhatsApp untuk ongkos kirim dan pembayaran, lalu klik "Tandai lunas" setelah uang benar-benar diterima.'],
		['Bagaimana memproses pengiriman pesanan online?', 'Di Pesanan Online, ubah statusnya bertahap: diproses, dikirim, lalu diterima. Ongkos kirim dan nomor resi belum dihitung otomatis, jadi sampaikan langsung ke pembeli.'],
		['Apakah pesanan online mengurangi stok dan masuk keuangan?', 'Ya, saat kamu klik "Tandai lunas". Stok berkurang, pemasukannya tercatat, dan jurnalnya dibuat otomatis, jadi jangan dicatat lagi di kasir atau Tambah Transaksi.\n\nSelama masih Belum Bayar, stok belum berkurang. Kalau pesanan lunas dibatalkan, stok dan pembukuannya ikut dikembalikan.'],
		['Apakah pembeli bisa membayar otomatis lewat Midtrans?', 'Belum. Halaman Integrasi menyediakan isian Midtrans, tetapi checkout toko saat ini belum menampilkan pembayaran otomatis. Pembayaran dikonfirmasi manual oleh admin toko.'],
		['Apakah stok tersambung otomatis dengan Shopee, Tokopedia, atau Lazada?', 'Belum. Akun Shopee sudah bisa dihubungkan lewat Integrasi → Shopee, tetapi sinkronisasi pesanan dan stoknya belum tersedia. Tokopedia dan Lazada belum bisa dihubungkan. Untuk sementara, sesuaikan stok secara manual.'],
		['Bagaimana mengatur website katalog?', 'Tekan Ctrl + K lalu buka Website Katalog (di HP: Fitur → Website). Isi alamat, tema, warna, judul, dan nomor WhatsApp admin, lalu aktifkan Status Publikasi. Tombol pesan di website akan membuka WhatsApp ke nomor itu.']
	],
	cs: [
		['Bagaimana membuat dan membalas tiket pelanggan?', L('Buka Layanan Pelanggan → Ticketing System.', 'Klik Buat Tiket, isi subjek, prioritas, dan masalahnya.', 'Pilih tiketnya lalu tulis balasan di kolom percakapan.', 'Ubah statusnya saat masalah selesai.')],
		['Apakah chat WhatsApp atau email pelanggan otomatis menjadi tiket?', 'Belum. Tiket dibuat oleh kamu atau tim CS. Catat keluhan dari WhatsApp, email, atau telepon sebagai tiket supaya tidak terlewat.'],
		['Apa arti status dan prioritas tiket?', 'Status: Terbuka, Diproses, Selesai, dan Ditutup. Prioritas: Low, Medium, High, dan Urgent. Dahulukan Urgent. Dasbor Layanan menampilkan jumlahnya secara terpisah.'],
		['Apa gunanya Knowledge Base?', 'Tempat menyimpan jawaban baku untuk pertanyaan yang sering datang, misalnya aturan pengembalian barang, supaya semua staf menjawab dengan isi yang sama.']
	],
	ai: [
		['Apa saja yang bisa dilakukan asisten AI?', 'Menjawab pertanyaan dari data unitmu ("omzet hari ini berapa?", "stok apa yang menipis?"), menyiapkan transaksi dari kalimat, membaca foto nota, serta menunjukkan letak menu. Di web, klik ikon chat di kanan bawah. Di HP, tekan tombol AI di tengah menu bawah.'],
		['Bagaimana mencatat transaksi lewat chat?', 'Tulis seperti "catat beli gula 50rb tunai". AI menampilkan rinciannya dulu. Periksa nominal, akun, dan metode bayarnya, lalu simpan. Tidak ada yang tercatat sebelum kamu menyetujuinya.'],
		['Bisa mencatat dari foto nota?', 'Bisa. Di chat web, klik Foto Nota lalu ambil atau pilih foto nota, struk, atau bukti transfer. Pastikan tulisannya terang dan tidak buram. Selalu cek hasilnya sebelum disimpan.'],
		['Apakah jawaban AI selalu benar?', 'Tidak selalu. AI bisa salah membaca nota atau salah menafsirkan pertanyaan. Untuk keputusan penting, cocokkan dengan halaman Laporan. Angka di Laporan yang menjadi pegangan.'],
		['Kenapa AI menolak atau berhenti menjawab?', 'Pemakaian AI dibatasi 20 permintaan per menit dan 300 per hari untuk tiap akun. Tunggu sebentar lalu coba lagi. Kalau tetap gagal, periksa koneksi internet.'],
		['Apakah data saya dikirim ke pihak lain saat memakai AI?', 'Pertanyaanmu dan data yang diperlukan untuk menjawabnya dikirim ke layanan AI untuk diproses. Jangan mengetik password, PIN, atau nomor kartu di chat.'],
		['Apa itu AI Financial Advisor?', 'Halaman yang menganalisis keuangan unit dari data 3 bulan terakhir dan memberi saran. Kamu bisa menulis pertanyaan khusus, misalnya "kenapa pengeluaran bulan ini tinggi?". Di HP, buka AI → Analisis.']
	],
	hp: [
		['Apakah kasir di HP tetap bisa dipakai saat internet mati?', 'Bisa. Penjualan kasir dan pencatatan transaksi disimpan di HP, lalu dikirim otomatis saat internet kembali dan tidak tercatat dua kali. Fitur lain tetap butuh internet; data yang tampil adalah simpanan terakhir.'],
		['Bagaimana mengecek data offline yang belum terkirim?', 'Buka Fitur → Sinkronisasi. Tekan Kirim sekarang kalau mau langsung mengirim. Jangan menghapus aplikasi atau datanya selama masih ada data yang menunggu.'],
		['Ada data offline yang ditolak server. Harus bagaimana?', 'Buka Fitur → Sinkronisasi dan baca alasannya, misalnya stok tidak cukup. Perbaiki penyebabnya lalu tekan datanya untuk mengirim lagi. Kalau dihapus, penjualannya harus dicatat ulang.'],
		['Bagaimana menghubungkan printer struk Bluetooth?', L('Nyalakan printer thermal 58 mm.', 'Pasangkan printernya lewat pengaturan Bluetooth HP.', 'Di aplikasi, selesaikan satu penjualan lalu tekan Cetak struk.', 'Izinkan akses Bluetooth, lalu pilih printernya.') + '\n\nPrinter diingat untuk berikutnya. Untuk mengganti, pilih Lupakan printer.'],
		['Bagaimana memindai barcode dengan HP?', 'Tekan ikon pindai di Kasir, lalu arahkan kamera ke barcode. Izinkan akses kamera saat diminta. Kode harus sama dengan barcode atau SKU produk. Kalau barcodenya rusak, ketik angkanya.'],
		['Apakah data di HP dan web sama?', 'Ya, keduanya memakai data yang sama asalkan akun dan unitnya sama. Tarik layar ke bawah atau buka ulang halamannya kalau perubahan belum terlihat.'],
		['Aplikasi tidak bisa terhubung ke server. Apa yang dicek?', L('Coba buka situs lain untuk memastikan internet jalan.', 'Buka Akun → Pengaturan → Diagnostik koneksi. Bagian yang bermasalah akan ditandai.', 'Pastikan Alamat server tidak berubah. Biarkan seperti bawaan kecuali diminta admin.', 'Keluar lalu masuk lagi kalau sesi login habis.')],
		['Fitur apa yang hanya ada di web?', 'Kustomisasi kasir, open bill, editor desain landing page, dan Analisis Iklan. Sebaliknya, rekap PPN, tugas CRM, pencatatan cuti, dan buka kembali tutup buku ada di aplikasi HP.']
	],
	langganan: [
		['Apa saja paket yang tersedia?', '• Free (Rp 0): 3 unit bisnis, 2 GB.\n• Pro Hub (Rp 149.000 per bulan): 10 unit bisnis, 20 GB.\n• Enterprise (Rp 499.000 per bulan): unit bisnis tanpa batas, 100 GB.\n\nRincian lengkapnya ada di Paket & Tagihan (tekan Ctrl + K), atau di HP: Akun → Paket langganan.'],
		['Bagaimana menaikkan paket?', 'Buka Paket & Tagihan, pilih Pro atau Enterprise, lalu selesaikan pembayaran lewat Midtrans. Paket aktif setelah pembayaran terkonfirmasi.'],
		['Sudah bayar tetapi paket belum berubah?', 'Tunggu beberapa menit lalu muat ulang halamannya. Kalau belum berubah juga, kirim tiket ke tim Bizgrow dan sertakan Order ID dari bukti pembayaran. Jangan membayar dua kali.'],
		['Kenapa tidak bisa menambah unit bisnis lagi?', 'Jumlah unit sudah mencapai batas paket. Naikkan paket atau hapus unit yang tidak dipakai. Pemakaianmu terlihat di halaman Paket & Tagihan, atau di HP: Fitur → Pemakaian.']
	],
	sistem: [
		['Apakah pengguna lain bisa melihat data bisnis saya?', 'Tidak. Setiap unit hanya bisa dibuka oleh pemiliknya dan oleh staf yang kamu daftarkan lewat portal unit itu. Password disimpan dalam bentuk teracak, bukan tulisan aslinya.'],
		['Bagaimana menjaga akun tetap aman?', '• Pakai password yang tidak dipakai di tempat lain.\n• Beri staf akun portal, jangan akun pemilik.\n• Nonaktifkan karyawan yang sudah berhenti.\n• Buat ulang tautan portal kalau pernah tersebar.\n• Keluar dari akun setelah memakai komputer bersama.\n\nTim Bizgrow tidak pernah meminta password atau PIN.'],
		['Bagaimana menyimpan salinan data saya?', 'Di aplikasi HP, buka Fitur → Ekspor / Impor untuk mengunduh produk, keuangan, atau pelanggan sebagai Excel, CSV, atau PDF. Di web, riwayat transaksi bisa diunduh sebagai PDF atau XLSX. Biasakan mengunduhnya setiap akhir bulan.'],
		['Di mana melihat siapa melakukan apa?', 'Klik ikon lonceng untuk notifikasi terbaru, atau buka Pusat Notifikasi untuk riwayat aktivitas. Dashboard unit juga menampilkan Audit Log Sistem.'],
		['Halaman gagal dimuat atau muncul galat. Apa yang harus dicoba?', L('Muat ulang halaman.', 'Keluar lalu masuk lagi.', 'Coba jendela penyamaran atau browser lain.', 'Buka Pusat Bantuan → Status untuk menguji server dan database.', 'Kalau masih gagal, kirim tiket dan sebutkan halaman, jam kejadian, serta pesan galatnya.')],
		['Bagaimana menghubungi tim Bizgrow?', 'Di web, isi form "Hubungi dukungan" di halaman Pusat Bantuan. Di aplikasi HP, buka Bantuan → Hubungi. Ceritakan apa yang kamu lakukan, apa yang terjadi, dan apa yang seharusnya terjadi. Jangan menyertakan password.']
	]
};

export const FAQS = Object.entries(ISI).flatMap(([cat, daftar]) => daftar.map(([q, a]) => ({ q, a, cat })));

const WARNA = {
	biru: { color: 'border-blue-500 bg-blue-50/20 dark:bg-blue-950/10', iconColor: 'text-blue-500' },
	nila: { color: 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/10', iconColor: 'text-indigo-500' },
	ungu: { color: 'border-fuchsia-500 bg-fuchsia-50/20 dark:bg-fuchsia-950/10', iconColor: 'text-fuchsia-500' },
	toska: { color: 'border-cyan-500 bg-cyan-50/20 dark:bg-cyan-950/10', iconColor: 'text-cyan-500' },
	kuning: { color: 'border-amber-500 bg-amber-50/20 dark:bg-amber-950/10', iconColor: 'text-amber-500' }
};

export const PANDUAN = [
	{
		title: 'Mulai dari Nol', desc: 'Urutan menyiapkan Bizgrow sampai penjualan pertama.', ...WARNA.nila,
		steps: ['Buat unit bisnis. Akun COA dan pengaturan kasir disusun otomatis sesuai kategori.', 'Tambahkan produk lengkap dengan modal, harga jual, stok, dan stok minimum.', 'Tambahkan karyawan dan bagikan tautan portal kalau ada staf.', 'Buka shift, lalu lakukan penjualan pertama di kasir.', 'Cek Dashboard dan Laporan untuk memastikan angkanya masuk.']
	},
	{
		title: 'Point of Sales (Kasir POS)', desc: 'Dari buka shift sampai tutup shift.', ...WARNA.nila,
		steps: ['Buka shift dengan mengisi modal awal laci.', 'Pilih produk, cari namanya, atau pindai barcode.', 'Isi pelanggan, jenis pesanan, diskon, atau voucher bila perlu.', 'Pilih metode bayar. Untuk QRIS, debit, dan transfer, pastikan dulu uangnya sudah masuk.', 'Cetak struk atau kirim lewat WhatsApp. Stok dan jurnal diperbarui otomatis.', 'Hitung uang di laci lalu tutup shift. Selisihnya tercatat.']
	},
	{
		title: 'Produk & Stok', desc: 'Menjaga stok di sistem sama dengan stok di rak.', ...WARNA.kuning,
		steps: ['Isi HPP tiap produk supaya laba terhitung benar.', 'Atur stok minimum supaya peringatan muncul tepat waktu.', 'Catat barang rusak atau hilang lewat Kelola Stok, lengkap dengan alasannya.', 'Lakukan stok opname secara rutin, misalnya setiap akhir bulan.']
	},
	{
		title: 'Pengadaan Barang', desc: 'Memesan, menerima, dan membayar barang dari supplier.', ...WARNA.kuning,
		steps: ['Lihat Saran Restock untuk tahu barang yang perlu dipesan.', 'Buat PO, periksa, lalu tandai Kirim ke Supplier.', 'Klik Terima Barang sesuai jumlah yang datang. Stok bertambah di langkah ini.', 'Catat Tagihan sesuai faktur, lalu Bayar saat jatuh tempo.', 'Pakai Retur kalau ada barang rusak atau salah kirim.']
	},
	{
		title: 'Keuangan & Akuntansi', desc: 'Transaksi harian, piutang, hutang, sampai tutup buku.', ...WARNA.biru,
		steps: ['Pastikan COA sudah ada di Master Data sebelum mencatat transaksi.', 'Catat pemasukan dan pengeluaran di Tambah Transaksi. Jurnalnya dibuat otomatis.', 'Kelola tagihan pelanggan di Piutang (AR) dan tagihan supplier di Hutang (AP).', 'Pakai Jurnal Umum hanya untuk hal khusus, seperti penyusutan atau koreksi.', 'Periksa Laba Rugi dan Neraca di akhir bulan, lalu kunci periodenya lewat Tutup Buku.']
	},
	{
		title: 'SDM & Payroll', desc: 'Data karyawan, akses staf, absensi, dan gaji.', ...WARNA.toska,
		steps: ['Tambahkan karyawan beserta jabatan, peran akses, dan gaji pokok.', 'Buat tautan portal di Pengaturan unit lalu bagikan ke staf.', 'Catat absensi setiap hari.', 'Buat payroll setiap bulan, periksa, transfer gajinya, lalu tandai lunas.', 'Nonaktifkan karyawan yang berhenti supaya aksesnya tertutup.']
	},
	{
		title: 'Penjualan & CRM', desc: 'Dari calon pelanggan sampai pesanan.', ...WARNA.biru,
		steps: ['Simpan calon pelanggan di Kontak CRM.', 'Buat deal di Pipeline dan pindahkan sesuai tahapnya.', 'Catat setiap telepon dan pertemuan di Aktivitas.', 'Kirim penawaran, lalu jadikan sales order setelah disetujui.', 'Catat penjualannya di kasir atau Piutang supaya masuk pembukuan.']
	},
	{
		title: 'Landing Page & Iklan', desc: 'Membuat halaman promosi dan mengukur hasil iklannya.', ...WARNA.ungu,
		steps: ['Buat halaman dari template atau dari cerita usahamu dengan bantuan AI.', 'Ganti teks, foto, dan nomor WhatsApp, lalu cek tampilannya di HP.', 'Terbitkan halamannya.', 'Buat tautan berbeda untuk tiap iklan di menu Analisis.', 'Isi biaya iklan dan masukkan kode WhatsApp dari pembeli.', 'Bandingkan omzet dan biaya tiap iklan, lalu hentikan yang rugi.']
	},
	{
		title: 'Toko Online', desc: 'Membuka toko dan memproses pesanannya.', ...WARNA.kuning,
		steps: ['Isi nama dan alamat toko, lalu aktifkan Status Toko.', 'Pastikan produk berstatus Active, punya foto, dan stoknya benar.', 'Bagikan alamat toko ke pelanggan.', 'Hubungi pembeli untuk ongkos kirim dan pembayaran saat ada pesanan masuk.', 'Klik Tandai lunas setelah uang diterima. Stok dan keuangan diperbarui otomatis.', 'Ubah status pengirimannya sampai pesanan diterima.']
	},
	{
		title: 'Layanan Pelanggan', desc: 'Mencatat dan menyelesaikan keluhan.', ...WARNA.toska,
		steps: ['Buat tiket untuk setiap keluhan dari WhatsApp, email, atau telepon.', 'Beri prioritas dan dahulukan yang Urgent.', 'Balas lewat percakapan tiket supaya riwayatnya tersimpan.', 'Simpan jawaban yang sering dipakai di Knowledge Base.', 'Ubah status menjadi Selesai setelah masalahnya beres.']
	}
];

/** Kelompok kendala: label & ringkasan untuk kartu pilihan. */
export const KATEGORI_KENDALA = {
	akun: { label: 'Login & akun', ringkas: 'Tidak bisa masuk, email reset tidak datang, data terlihat kosong.' },
	pos: { label: 'Kasir & perangkat', ringkas: 'Printer struk, pemindai barcode, laci kasir, produk tidak muncul.' },
	finance: { label: 'Keuangan', ringkas: 'Transaksi ditolak, neraca tidak seimbang, laba terasa salah.' },
	produk: { label: 'Produk & impor', ringkas: 'Stok tidak cocok, impor gagal, foto tidak bisa diunggah.' },
	online: { label: 'Toko & landing page', ringkas: 'Halaman tidak bisa dibuka, pesanan dan kunjungan tidak tercatat.' },
	hp: { label: 'Aplikasi HP', ringkas: 'Tidak tersambung, data offline tertahan, izin kamera dan Bluetooth.' }
};

export const TROUBLESHOOT = {
	akun: [
		{ problem: 'Tidak bisa login padahal password benar', solution: L('Pastikan Caps Lock mati dan tidak ada spasi di belakang email.', 'Kalau dulu mendaftar lewat Google, pakai tombol Masuk dengan Google.', 'Kalau muncul "Terlalu banyak percobaan", tunggu sesuai waktu yang tertulis.', 'Kalau tetap gagal, reset lewat "Lupa password?".') },
		{ problem: 'Email reset password tidak datang', solution: L('Tunggu beberapa menit lalu cek folder spam dan promosi.', 'Pastikan email yang diisi sama dengan email akunmu.', 'Minta ulang sekali lagi. Pakai tautan dari email yang paling baru.', 'Tautan hanya berlaku 1 jam.') },
		{ problem: 'Data bisnis terlihat kosong', solution: L('Cek nama unit yang sedang dibuka lalu pindah ke unit yang benar.', 'Cek filter tanggal atau bulan di halaman itu.', 'Pastikan masuk dengan akun yang sama seperti biasanya.', 'Muat ulang halaman.') },
		{ problem: 'Staf tidak bisa masuk portal', solution: L('Pastikan stafnya memakai tautan portal yang terbaru, bukan halaman login pemilik.', 'Cek email kerja dan status karyawannya masih aktif.', 'Atur ulang password di profil karyawan → Akses Portal & PIN Kasir.') }
	],
	pos: [
		{ problem: 'Printer struk tidak mencetak di komputer', solution: L('Pastikan printer menyala, kertasnya ada, dan kabelnya terpasang.', 'Coba cetak halaman uji dari pengaturan printer komputer. Kalau gagal, pasang ulang drivernya.', 'Klik Cetak di Bizgrow, lalu pilih printer thermal di jendela cetak browser.', 'Kalau hasilnya terpotong, pilih ukuran kertas 58 mm atau 80 mm dan margin "Tidak ada".') },
		{ problem: 'Printer tidak tersambung ke browser', solution: L('Pakai Chrome atau Edge. Safari, Firefox, dan semua browser di iPhone tidak mendukungnya.', 'Pastikan printer menyala dan tidak sedang tersambung ke HP atau aplikasi lain.', 'Kalau printer Bluetooth tidak ada di daftar atau ditolak, kemungkinan printernya memakai Bluetooth jenis lama. Pakai kabel USB, aplikasi HP, atau aplikasi desktop.', 'Di Windows, printer USB dipegang sistem. Pakai aplikasi desktop atau jendela cetak biasa.') },
		{ problem: 'Printer Bluetooth tidak muncul di HP', solution: L('Nyalakan Bluetooth dan printernya.', 'Pasangkan printer di pengaturan Bluetooth HP terlebih dahulu.', 'Izinkan akses Bluetooth (Perangkat di sekitar) untuk aplikasi Bizgrow.', 'Pastikan printer tidak sedang tersambung ke HP lain.') },
		{ problem: 'Pemindai barcode tidak menemukan produk', solution: L('Cek barcode atau SKU produknya sama persis dengan kode di kemasan.', 'Izinkan akses kamera saat browser memintanya.', 'Bersihkan lensa dan pastikan cahayanya cukup.', 'Untuk alat pemindai USB, klik dulu kolom pencarian kasir sebelum memindai.') },
		{ problem: 'Laci kasir tidak terbuka otomatis', solution: L('Laci biasanya dicolok ke printer struk, bukan ke komputer.', 'Aktifkan pilihan buka laci (cash drawer) di pengaturan driver printer.', 'Pastikan kunci lacinya tidak dalam posisi terkunci.') },
		{ problem: 'Produk tidak muncul di kasir', solution: L('Pastikan jenisnya Barang Jadi.', 'Nyalakan "Tampil di POS" di Kelola POS → Produk POS.', 'Hapus kata pencarian dan pilih kategori Semua.', 'Pastikan unit yang dibuka benar.') }
	],
	finance: [
		{ problem: 'Transaksi ditolak karena periode sudah ditutup', solution: L('Cek tanggal transaksinya.', 'Kalau tanggalnya salah, ganti ke tanggal yang benar.', 'Kalau memang harus masuk periode itu, buka kembali periodenya lewat aplikasi HP: Fitur → Tutup Buku.', 'Tutup lagi setelah koreksi selesai.') },
		{ problem: 'Neraca tidak seimbang', solution: L('Lihat nilai selisih di bawah Laporan → Neraca.', 'Cari jurnal manual yang debit dan kreditnya berbeda di Jurnal Umum.', 'Periksa tipe akun di Bagan Akun (COA).', 'Perbaiki dengan menghapus transaksi yang salah lalu mencatat ulang.') },
		{ problem: 'Laba terlihat terlalu besar', solution: L('Periksa HPP produk. Kalau kosong, seluruh harga jual dianggap laba.', 'Pastikan pengeluaran, gaji, dan tagihan supplier sudah dicatat.', 'Cek bulan dan tahun yang dipilih di laporan.', 'Cari transaksi pemasukan yang tercatat dua kali di Riwayat Transaksi.') },
		{ problem: 'Stok tidak cukup saat mencatat penjualan', solution: L('Cek stok produknya, termasuk stok varian yang dipilih.', 'Kalau barangnya ada, perbarui stok lewat Kelola Stok atau terima barang dari PO.', 'Ulangi penjualannya.') }
	],
	produk: [
		{ problem: 'Stok di sistem berbeda dengan stok di rak', solution: L('Buka riwayat stok produknya dan cari perubahan yang tidak dikenal.', 'Cek PO yang sudah datang tetapi belum diterima di sistem.', 'Cek pesanan toko online yang sudah dibayar tetapi belum ditandai lunas.', 'Samakan angkanya lewat Stok Opname dan tulis alasannya.') },
		{ problem: 'File impor ditolak', solution: L('Simpan sebagai .xlsx atau .csv.', 'Taruh judul kolom di baris pertama dan pastikan ada kolom nama.', 'Tulis harga dan stok sebagai angka tanpa "Rp" atau titik.', 'Pecah file kalau lebih dari 2.000 baris atau 5 MB.') },
		{ problem: 'Foto tidak bisa diunggah', solution: L('Pakai JPG, PNG, atau WebP.', 'Perkecil gambarnya kalau lebih dari 5 MB.', 'Coba lagi dengan koneksi yang lebih stabil.') }
	],
	online: [
		{ problem: 'Landing page tidak bisa dibuka pengunjung', solution: L('Pastikan halamannya sudah diterbitkan, bukan masih draf.', 'Salin ulang tautannya dari daftar landing page. Alamat lama mati kalau alamatnya pernah diganti.', 'Buka di jendela penyamaran untuk melihat yang dilihat pengunjung.') },
		{ problem: 'Toko online tidak bisa dibuka', solution: L('Aktifkan Status Toko di E-Commerce → Pengaturan Toko.', 'Simpan, lalu klik Kunjungi Toko untuk mendapat alamat yang benar.') },
		{ problem: 'Kunjungan landing page tetap nol', solution: L('Buka halamannya di jendela penyamaran. Kunjunganmu saat login tidak dihitung.', 'Cek rentang tanggal di Analisis.', 'Pastikan tautan di iklan mengarah ke halaman yang benar.') },
		{ problem: 'Stok Shopee atau Tokopedia tidak ikut berkurang', solution: 'Sinkronisasi stok dengan marketplace belum tersedia. Ubah stoknya di aplikasi marketplace setiap ada penjualan di toko, dan catat penjualan marketplace di Bizgrow supaya laporanmu lengkap.' }
	],
	hp: [
		{ problem: 'Aplikasi tidak tersambung ke server', solution: L('Cek internet dengan membuka situs lain.', 'Buka Akun → Pengaturan → Diagnostik koneksi.', 'Kembalikan Alamat server ke bawaan kalau pernah diubah.', 'Keluar lalu masuk lagi. Kirim dulu data yang masih menunggu di Sinkronisasi.') },
		{ problem: 'Penjualan offline belum masuk', solution: L('Pastikan HP sudah tersambung ke internet.', 'Buka Fitur → Sinkronisasi lalu tekan Kirim sekarang.', 'Kalau ada yang ditolak, baca alasannya, perbaiki, lalu tekan untuk mengirim lagi.') },
		{ problem: 'Kamera atau Bluetooth tidak bisa dipakai', solution: L('Buka pengaturan HP → Aplikasi → Bizgrow → Izin.', 'Izinkan Kamera untuk pindai barcode dan Perangkat di sekitar untuk printer.', 'Buka ulang aplikasinya.') }
	]
};
