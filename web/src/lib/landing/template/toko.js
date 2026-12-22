/** Toko: banyak barang, produk diambil dari toko pengguna. */
import { B } from '../blok.js';
import { form, ke, q, t, wa } from './alat.js';

export const TOKO = [
	t('tanaman-hias', 'Tanaman Hias', 'Toko', 'Hijau dan lapang, dengan panduan memilih tanaman.', ['#2e6b46', '#d88a4a', '#1a2a20', '#ffffff', '#ecf3ed', 'Figtree', 'Figtree', 22], (o) => [
		B.navigasi({ ...o, menu: [['Koleksi', 'produk'], ['Cocok di mana?', 'biaya'], ['Kirim', 'faq']], tombol: 'Tanya', aksi: wa('Halo, saya mau tanya soal tanaman') }),
		B.pembukaBingkai({ gambar: 'kamar-hijau', judul: 'Satu pot bisa mengubah satu ruangan', teks: 'Tanaman yang sudah kami rawat minimal sebulan sebelum dijual, jadi tidak kaget pindah rumah.', tombol: 'Pilih tanaman', aksi: ke('produk') }),
		B.produk({ judul: 'Siap dikirim minggu ini', kiri: true, kolom: 4, jumlah: 8 }),
		B.tabel({ judul: 'Cahaya rumahmu seperti apa?', kepala: 'Tanaman | Cahaya | Siram | Aman untuk kucing', unggul: 1, baris: ['Kaktus | Terik | 2 minggu sekali | ya', 'Lidah mertua | Redup | 2 minggu sekali | tidak', 'Calathea | Teduh terang | 3 hari sekali | ya', 'Monstera | Terang | Seminggu sekali | tidak'] }),
		B.selang({ butir: [['bibit', 'Dibungkus dua lapis', 'Pot diganjal kertas, daun dilindungi tabung karton. Foto sebelum kirim selalu kami kirimkan.'], ['kaktus', 'Kartu rawat di setiap pot', 'Isinya singkat: kapan disiram, di mana ditaruh, dan tanda kalau tanaman tidak betah.']] }),
		B.garansi({ judul: 'Layu di jalan? Kami kirim ulang', teks: 'Kirim foto dalam 24 jam setelah paket dibuka.' }), B.faq({ butir: [['Bisa kirim luar pulau?', 'Bisa, dengan surat karantina. Biayanya kami hitungkan dulu.'], ['Boleh pilih pot lain?', 'Boleh, sebutkan warna pot saat memesan.'], ['Ada toko fisiknya?', 'Tulis alamat dan jam bukanya di sini.']] }), B.kakiLengkap(o)
	]),
	t('furnitur', 'Furnitur', 'Toko', 'Gaya katalog interior dengan foto ruangan utuh.', ['#7a5230', '#4f6b5c', '#241c15', '#ffffff', '#f5f0ea', 'Manrope', 'Manrope', 4], (o) => [
		B.navigasi({ ...o, menu: [['Ruangan', 'layanan'], ['Produk', 'produk'], ['Ukuran khusus', 'form']], tombol: '' }),
		B.pembukaTepi({ gambar: 'ruang-boho', tinggi: 600, judul: 'Kursi yang lebih dulu diduduki, baru dijual', ukuran: 64, teks: 'Kayu jati perhutani dan rotan alami, dirakit di bengkel kami sendiri.', tombol: 'Lihat per ruangan' }),
		B.kartuLayanan({ judul: 'Belanja per ruangan', aksi: ke('produk'), letak: 'atas', rasio: '4/5', butir: [['sofa-abu', 'Ruang tamu', 'Sofa, meja, rak', ''], ['kamar-klasik', 'Kamar tidur', 'Ranjang dan nakas', ''], ['sudut-duduk', 'Ruang kerja', 'Meja dan kursi', '']] }),
		B.produk({ judul: 'Paling banyak dicari', kiri: true, kolom: 3, jumlah: 6 }),
		B.fotoTumpuk({ gambar: ['tukang-kayu', 'kursi-kuning'], judul: 'Satu perajin untuk satu perabot', teks: 'Dari memotong papan sampai menggosok minyak terakhir, satu orang yang bertanggung jawab.', kutipan: 'Sambungan yang benar tidak perlu paku.', sumber: 'Nama kepala bengkel' }),
		B.formulir({ judul: 'Butuh ukuran khusus?', teks: 'Kirim ukuran ruangan dan contoh gambar. Perkiraan harga kami balas dalam dua hari kerja.', form: form('Minta perkiraan', [q('Jenis perabot', 'pilihan', true, 'Sofa, Meja, Lemari, Ranjang, Lainnya'), q('Kota', 'teks', true), q('Ukuran dan catatan', 'panjang')]) }), B.infoTiga({ butir: [['Bengkel', 'Tulis alamat bengkel<br>dan patokannya'], ['Kunjungan', 'Senin sampai Sabtu<br>08.00–16.00'], ['Pengiriman', 'Truk sendiri untuk Jawa,<br>kargo untuk luar pulau']] }), B.kakiBesar(o)
	]),
	t('kaos-sablon', 'Kaos dan Sablon', 'Toko', 'Kaos polos, sablon satuan, sampai seragam komunitas.', ['#1a1a1a', '#e5b321', '#1a1a1a', '#ffffff', '#f3f2ee', 'Archivo', 'League Spartan', 6], (o) => [
		B.navigasi({ ...o, menu: [['Kaos polos', 'produk'], ['Harga sablon', 'biaya'], ['Kirim desain', 'form']], tombol: '' }),
		B.pembukaTepi({ gambar: 'rak-kaos', tinggi: 540, judul: 'Satu lembar boleh, seribu juga siap', ukuran: 76, teks: 'Kaos katun 24s dengan sablon yang tidak retak. Desain dicek gratis sebelum naik cetak.', tombol: 'Kirim desain', aksi: ke('form') }),
		B.produk({ judul: 'Kaos polos siap kirim', kiri: true, kolom: 4, jumlah: 8 }),
		B.tabel({ judul: 'Harga sablon per lembar', kepala: 'Jumlah | 1 warna | Penuh warna | Selesai', unggul: 2, baris: ['1–11 | Rp 75.000 | Rp 90.000 | 2 hari', '12–49 | Rp 58.000 | Rp 72.000 | 5 hari', '50–199 | Rp 49.000 | Rp 63.000 | 8 hari', '200 ke atas | Rp 42.000 | Rp 55.000 | 14 hari'] }),
		B.selang({ butir: [['kaos-putih', 'Contoh dulu, baru banyak', 'Untuk pesanan 12 lembar ke atas, satu kaos contoh kami buat dan foto sebelum sisanya dikerjakan.'], ['jaket', 'Bisa juga jaket dan topi', 'Bordir untuk bahan tebal, sablon untuk katun. Kami beri tahu mana yang lebih awet.']] }),
		B.formulir({ judul: 'Kirim desainmu', teks: 'Gambar kasar pun tidak apa-apa, tim kami bantu rapikan.', form: form('Minta harga', [q('Jumlah', 'teks', true), q('Dipakai tanggal', 'tanggal'), q('Bahan', 'pilihan', true, 'Kaos, Polo, Jaket, Topi'), q('Ukuran', 'pilihan', false, 'Campur, S, M, L, XL')]) }), B.kakiBesar(o)
	]),
	t('busana-wanita', 'Busana Wanita', 'Toko', 'Warna krem lembut, bahan dijelaskan apa adanya.', ['#8b5e4b', '#5d7a78', '#2f2420', '#ffffff', '#f9f3ee', 'Plus Jakarta Sans', 'Marcellus', 0], (o) => [
		B.pengumuman({ teks: 'Gratis tukar ukuran untuk pembelian pertama' }),
		B.navigasiTengah({ ...o, menu: [['Baru', 'produk'], ['Bahan', 'biaya'], ['Reseller', 'form']] }),
		B.pembukaMajalah({ gambar: ['lemari-gaun', 'baju-krem'], judul: 'Sepuluh potong untuk sebulan', ukuran: 112, teks: 'Koleksi kecil yang semuanya bisa dipadukan. Warnanya tenang, potongannya longgar.', tombol: 'Lihat koleksi' }),
		B.produkGeser({ judul: 'Baru minggu ini' }),
		B.fotoTeks({ gambar: 'gantungan-baju', sudut: 0, judul: 'Warna yang tidak berubah setelah dicuci', teks: 'Kami cuci sepuluh kali sebelum satu warna masuk katalog. Yang luntur tidak kami jual.', poin: ['Jahit tepi rapat', 'Kantong di semua gaun', 'Label nama bisa dilepas'], balik: true }),
		B.tabel({ judul: 'Pilih bahan sesuai harimu', kepala: 'Bahan | Terasa | Disetrika | Cocok untuk', unggul: 1, baris: ['Linen | Sejuk, bertekstur | Sedikit | Jalan santai', 'Katun | Adem, lembut | ya | Harian', 'Rayon | Jatuh, ringan | ya | Kerja', 'Rajut | Hangat | tidak | Perjalanan'] }),
		B.formulir({ judul: 'Jadi reseller', teks: 'Mulai dari enam potong, boleh campur model.', gaya: { latar: 'latar' }, form: form('Minta daftar harga', [q('Kota', 'teks', true), q('Jualan di', 'pilihan', true, 'Instagram, TikTok, Toko, Belum mulai')]) }), B.kakiLengkap(o)
	]),
	t('toko-anak', 'Toko Anak dan Bayi', 'Toko', 'Bulat, cerah, dan mudah dicari menurut usia.', ['#d2453f', '#2f8f9d', '#33272a', '#ffffff', '#fff1ee', 'Quicksand', 'Quicksand', 32], (o) => [
		B.navigasi({ ...o, menu: [['Menurut usia', 'layanan'], ['Produk', 'produk'], ['Tukar ukuran', 'faq']], tombol: '' }),
		B.pembuka({ gambar: 'bayi-main', bentuk: 'gumpal', label: 'Usia 0 sampai 6 tahun', judul: 'Baju yang boleh kotor, mainan yang boleh jatuh', ukuran: 58, teks: 'Semua yang dibutuhkan anak yang tidak bisa diam.', tombol: 'Belanja menurut usia', aksi: ke('layanan'), gaya: { bentukBawah: 'gelombang', tinggiBentuk: 60, padBawah: 120 } }),
		B.kartuWarna({ judul: 'Mulai dari umurnya', jangkar: 'layanan', sudut: 32, butir: [['hati', '0–12 bulan', 'Kancing depan, jahitan di luar.'], ['jempol', '1–3 tahun', 'Lutut dobel, karet pinggang.'], ['petir', '4–6 tahun', 'Bisa dipakai sendiri tanpa dibantu.']] }),
		B.produk({ judul: 'Paling sering dibeli lagi', kolom: 4, jumlah: 8, gaya: { latar: 'lembut' } }),
		B.fotoTeks({ gambar: 'anak-ceria', bentuk: 'kubah', rasio: '1/1', judul: 'Dicoba dulu oleh anak kami', teks: 'Kalau gatal, sempit, atau susah dilepas, desainnya kami ulang.', poin: ['Katun 100% di bagian dalam', 'Tinta sablon berbasis air', 'Tanpa tali di leher'] }),
		B.faqTengah({ butir: [['Kalau kekecilan?', 'Tukar ukuran gratis dalam 14 hari, label belum dilepas.'], ['Bisa dibungkus kado?', 'Bisa, lengkap dengan kartu. Gratis.'], ['Ukurannya ikut umur?', 'Lebih tepat ikut tinggi badan, tabelnya ada di tiap produk.']], gaya: { latar: 'lembut' } }), B.kaki(o)
	]),
	t('sembako', 'Toko Sembako', 'Toko', 'Praktis: daftar harga, belanja lewat WhatsApp, jadwal antar.', ['#1d6b34', '#e39a1c', '#17251b', '#ffffff', '#eff6ec', 'Rubik', 'Rubik', 12], (o) => [
		B.pengumuman({ teks: 'Pesan sebelum jam 3 sore, diantar hari ini', gaya: { latar: 'aksen', teks: 'teks' } }),
		B.pembukaKisi({ gambar: ['sayur-pasar', 'buah-pasar'], judul: 'Belanja dapur tanpa antre', teks: 'Beras, telur, minyak, sampai cabai. Kirim daftarnya, kami siapkan dan antar.', tombol: 'Kirim daftar belanja', ikon: 'whatsapp', aksi: wa('Halo, saya mau belanja:\n1. '), poin: ['Bayar saat barang diterima', 'Gratis antar radius 3 km'] }),
		B.daftarHarga({ judul: 'Harga hari ini', menu: [['Kebutuhan pokok', ['Beras 5 kg', 'Rp 74.000', 'Pulen'], ['Minyak goreng 2 L', 'Rp 36.000', ''], ['Gula 1 kg', 'Rp 17.500', ''], ['Telur 1 kg', 'Rp 29.000', '']], ['Bumbu dan segar', ['Bawang merah 250 g', 'Rp 9.000', ''], ['Cabai rawit 100 g', 'Rp 7.000', ''], ['Tomat 500 g', 'Rp 6.500', ''], ['Tahu 10 potong', 'Rp 8.000', '']]] }),
		B.produk({ judul: 'Paling cepat habis', kiri: true, kolom: 4, jumlah: 8, gaya: { latar: 'lembut' } }),
		B.keunggulan({ judul: 'Cara belanjanya', kartu: false, butir: [['whatsapp', 'Kirim daftar', 'Tulis seadanya, foto catatan juga boleh.'], ['dompet', 'Kami hitungkan', 'Total dikirim sebelum barang berangkat.'], ['truk', 'Diantar', 'Jam 10 pagi dan jam 4 sore.']], gaya: { latar: 'latar' } }), B.lokasi(), B.kaki(o), B.bilah({ judul: 'Belanja lewat WhatsApp', aksi: wa('Halo, saya mau belanja') })
	]),
	t('perhiasan', 'Perhiasan', 'Toko', 'Gelap dan tenang, membuat kilau jadi pusat perhatian.', ['#d6b06a', '#b98a4a', '#f3ece0', '#121213', '#1c1b1c', 'Raleway', 'Cormorant Garamond', 0], (o) => [
		B.navigasiTengah({ ...o, ukuran: 36, menu: [['Koleksi', 'produk'], ['Kadar emas', 'biaya'], ['Pesan khusus', 'form']] }),
		B.pembukaFoto({ gambar: 'cincin-gelap', judul: 'Untuk janji yang tidak perlu diucapkan keras', ukuran: 82, teks: 'Cincin, kalung, dan anting emas yang dibuat satu per satu di bengkel kecil kami.', tombol: 'Lihat koleksi', aksi: ke('produk') }),
		B.galeriMozaik({ judul: 'Dari meja perajin', gambar: ['kalung', 'anting', 'gelang', 'cincin', 'cincin-gelap'], gaya: { padAtas: 40, padBawah: 40 } }),
		B.produk({ judul: 'Koleksi tersedia', kolom: 3, jumlah: 6 }),
		B.tabel({ judul: 'Kadar emas', kepala: 'Kadar | Warna | Dipakai harian | Cap', unggul: 1, baris: ['8K (375) | Kuning pucat | ya | 375', '17K (700) | Kuning | ya | 700', '24K (999) | Kuning pekat | Mudah tergores | 999'] }),
		B.formulirFoto({ gambar: 'gelang', judul: 'Buat dengan ukiran sendiri', teks: 'Ceritakan modelnya. Sketsa pertama gratis.', form: form('Kirim permintaan', [q('Jenis', 'pilihan', true, 'Cincin, Kalung, Gelang, Anting'), q('Dibutuhkan tanggal', 'tanggal'), q('Cerita singkat', 'panjang')]) }), B.infoTiga({}), B.kakiBesar(o)
	]),
	t('toko-bunga', 'Toko Bunga', 'Toko', 'Bunga segar dengan pilihan momen dan antar hari ini.', ['#a23b5c', '#5f7d4f', '#2c1b22', '#ffffff', '#fbf0f3', 'Outfit', 'Playfair Display', 16], (o) => [
		B.navigasi({ ...o, menu: [['Untuk momen', 'layanan'], ['Harga', 'menu'], ['Antar', 'jadwal']], tombol: 'Pesan', aksi: wa('Halo, saya mau pesan bunga') }),
		B.pembukaPilar({ gambar: ['buket', 'tulip', 'toko-bunga', 'bunga-putih'], judul: 'Bilang saja untuk siapa', ukuran: 76, teks: 'Kami yang memilih bunganya. Dirangkai pagi ini, sampai sebelum sore.', tombol: 'Pesan rangkaian', aksi: wa('Halo, saya mau pesan bunga untuk ') }),
		B.menuFoto({ gambar: 'bunga-hati', judul: 'Rangkaian dan harga', teks: 'Warna bisa menyesuaikan stok kebun hari itu.', butir: [['Buket genggam', 'Rp 95.000', '5 tangkai utama dan daun'], ['Buket sedang', 'Rp 175.000', '10 tangkai, kertas dan pita kain'], ['Buket besar', 'Rp 320.000', '20 tangkai campur'], ['Vas meja', 'Rp 240.000', 'Termasuk vas kaca'], ['Papan ucapan', 'Rp 650.000', '2 × 1,5 meter']], tombol: 'Tanya bunga hari ini', gaya: { latar: 'lembut' } }),
		B.kartuLayanan({ judul: 'Paling sering dipesan untuk', aksi: wa('Halo, saya mau pesan bunga'), letak: 'kotak', butir: [['pengantin', 'Pernikahan', 'Buket tangan dan bunga meja.', 'Tanya paket'], ['kado', 'Ulang tahun', 'Bisa digabung dengan kue.', 'Tanya paket'], ['bunga-putih', 'Duka cita', 'Diantar kurang dari tiga jam.', 'Tanya paket']] }),
		B.jadwal({ judul: 'Jam antar', teks: 'Pesan paling lambat dua jam sebelumnya.', butir: [['09.00', 'Antar pagi', 'Radius 10 km'], ['13.00', 'Antar siang', 'Radius 15 km'], ['17.00', 'Antar sore', 'Radius 10 km']] }), B.testimoni(), B.kakiLengkap(o)
	]),
	t('pet-shop', 'Toko Hewan', 'Toko', 'Ramah dan ceria, pilih menurut hewan peliharaan.', ['#2b4c9b', '#f2902f', '#1b2238', '#ffffff', '#eef2fb', 'Nunito', 'Nunito', 24], (o) => [
		B.navigasi({ ...o, menu: [['Kucing atau anjing', 'keunggulan'], ['Produk', 'produk'], ['Lokasi', 'lokasi']], tombol: 'Tanya', aksi: wa('Halo, saya mau tanya soal makanan hewan') }),
		B.pembukaDua({ judul: 'Siapa yang menunggu di rumah?', teks: 'Pilih dulu, kami tunjukkan yang cocok untuknya.', aksi: ke('produk'), butir: [['kucing-oranye', 'Kucing', 'Lihat kebutuhan kucing', 'Makanan, pasir, dan tempat garukan'], ['anjing', 'Anjing', 'Lihat kebutuhan anjing', 'Makanan, tali, dan mainan gigit']] }),
		B.produk({ judul: 'Rak paling depan', kiri: true, kolom: 4, jumlah: 8 }),
		B.kartuWarna({ diAksen: 'teks', butir: [['jam', 'Langganan makanan', 'Kami ingatkan sebelum karungnya habis.'], ['truk', 'Antar hari ini', 'Radius lima kilometer dari toko.'], ['pesan', 'Tanya dulu', 'Kirim umur dan berat, kami bantu pilih.']] }),
		B.fotoTeks({ gambar: 'kucing', judul: 'Ganti merek makanan? Pelan-pelan', teks: 'Campur sedikit demi sedikit selama tujuh hari supaya perutnya tidak kaget. Kami beri sampel gratis untuk minggu pertama.', poin: ['Sampel 50 gram', 'Catatan takaran harian', 'Boleh ditukar kalau tidak mau makan'], gaya: { latar: 'lembut' } }), B.lokasi(), B.kaki(o)
	]),
	t('keramik', 'Keramik Buatan Tangan', 'Toko', 'Gaya majalah: foto besar, sedikit kata.', ['#6d4a35', '#8d8a6a', '#27201b', '#fbf9f6', '#f0ebe4', 'DM Sans', 'Fraunces', 0], (o) => [
		B.navigasi({ ...o, menu: [['Koleksi', 'produk'], ['Studio', 'galeri'], ['Rawat', 'rincian']], tombol: '' }),
		B.pembukaMajalah({ gambar: ['keramik', 'tembikar'], judul: 'Tanah, air, dan sabar', ukuran: 128, teks: 'Cangkir dan piring yang diputar tangan di studio kecil. Bibirnya tidak pernah persis sama.', tombol: 'Lihat koleksi' }),
		B.produk({ judul: 'Baru keluar tungku', kiri: true, kolom: 3, jumlah: 6 }),
		B.kutipanFoto({ gambar: 'vas', teks: 'Satu dari sepuluh cangkir retak di tungku. Kami simpan, supaya ingat untuk pelan.', sumber: 'Nama pembuat' }),
		B.galeriGeser({ judul: 'Dari studio', gambar: ['tembikar', 'piring', 'keramik', 'vas', 'teh-poci'], tampil: 3, rasio: '4/5' }),
		B.rincian({ judul: 'Cara merawat', butir: [['Mesin cuci piring', 'Boleh, suhu rendah'], ['Microwave', 'Boleh, tanpa garis emas'], ['Air mendidih', 'Hangatkan cangkirnya dulu'], ['Retak halus di glasir', 'Wajar, bukan cacat']], gaya: { latar: 'lembut' } }), B.kakiBesar(o)
	]),
	t('thrift', 'Baju Bekas Pilihan', 'Toko', 'Berani dan padat, dengan jadwal rilis barang.', ['#c23a16', '#ffd23f', '#161311', '#ffffff', '#f4f0e8', 'Archivo', 'Anton', 0], (o) => [
		B.berjalan({ butir: ['Rilis tiap Jumat jam 7 malam', 'Satu barang satu orang', 'Sudah dicuci dan disetrika'], pemisah: 'bintang', gaya: { latar: 'aksen', teks: 'teks', padAtas: 14, padBawah: 14 } }),
		B.pembukaPilar({ gambar: ['baju-gantung', 'jaket', 'rak-celana', 'celana-kuning'], sudut: 0, judul: 'Pernah dipakai, belum pernah kamu temukan', ukuran: 84, teks: 'Jaket, denim, dan kemeja lama yang masih kuat jahitannya.', tombol: 'Lihat rilis minggu ini', aksi: ke('produk') }),
		B.produk({ judul: 'Rilis minggu ini', kiri: true, kolom: 4, jumlah: 12 }),
		B.keunggulan({ judul: 'Aturan mainnya', kiri: true, kartu: false, gaya: { latar: 'teks', teks: 'latar' }, butir: [['petir', 'Cepat dia dapat', 'Barang ditahan 30 menit setelah kamu bayar.'], ['kamera', 'Noda kami foto', 'Kalau ada cacat, fotonya ada di keterangan.'], ['grafik', 'Ukuran diukur ulang', 'Jangan percaya label lama, lihat angka cm.']] }),
		B.fotoTeks({ gambar: 'jaket', sudut: 0, rasio: '4/3', judul: 'Punya baju menganggur?', poin: ['Dibayar hari itu juga', 'Noda kecil masih kami terima', 'Bisa dijemput dalam kota'], teks: 'Kami beli per lembar atau tukar tambah. Kirim foto depan, belakang, dan labelnya.', tombol: 'Jual bajumu', aksi: wa('Halo, saya mau jual baju') }), B.daftarTunggu({ judul: 'Kabari saya sebelum rilis berikutnya' }), B.kakiBesar(o)
	])
];
