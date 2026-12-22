/** Template halaman. buat({ nama }) menghasilkan dokumen baru dengan nama usaha pengguna. */
import { bagian, elemen as el, halaman, kolom } from './model.js';
import { B } from './blok.js';
import { temaBernama } from './tema.js';
import { lolosHtml } from './alat.js';
import { urlFoto } from './foto.js';
import { isian, ke, polos, siram, wa } from './template/alat.js';
import { IKLAN } from './template/iklan.js';
import { TOKO } from './template/toko.js';
import { KULINER } from './template/kuliner.js';
import { JASA } from './template/jasa.js';
import { PERAWATAN } from './template/perawatan.js';
import { ACARA } from './template/acara.js';


/** Tujuan dipakai untuk menyaring di halaman pilih template. @type {{ kunci: string, nama: string, untuk: string, jelas: string, buat: (o?: { nama?: string }) => any }[]} */
const DASAR = [
	{
		kunci: 'iklan-produk', nama: 'Produk Perawatan', untuk: 'Iklan', jelas: 'Satu produk dari pembuka sampai harga. Cocok untuk iklan Meta dan TikTok.',
		buat: (o) => ({ ...halaman([
			B.pengumuman({ teks: 'Gratis ongkir se-Jawa untuk pembelian dua botol' }),
			B.pembukaBelah({ label: 'Pelembap tubuh lidah buaya', judul: 'Lembap dari pagi, tanpa rasa lengket', teks: 'Losion ringan untuk kulit kering dan sensitif. Cukup satu tekan untuk kedua lengan.', tombol: 'Lihat pilihan ukuran', aksi: ke('harga'), gambar: 'produk-botol' }),
			B.keunggulanFoto({ judul: 'Sedikit bahan, jelas fungsinya', gambar: 'perawatan-wajah' }),
			B.fotoTumpuk({ gambar: ['minyak-esensial', 'tanaman'], judul: 'Diracik dalam jumlah kecil', teks: 'Tiap botol diberi tanggal produksi supaya kamu selalu menerima yang segar.', kutipan: 'Saya buat ini karena kulit saya sendiri mudah kering.', sumber: 'Nama pendiri', gaya: { latar: 'lembut' } }),
			B.tabel({ judul: 'Bedanya dengan losion biasa', kepala: 'Yang kamu dapat | Losion ini | Losion biasa', baris: ['Tanpa pewangi tambahan | ya | tidak', 'Cepat meresap | ya | tidak', 'Tanggal produksi tertulis | ya | tidak', 'Isi | 250 ml | 200 ml'], gaya: { latar: 'latar' } }),
			B.harga({ judul: 'Pilih isi paket', sub: 'Makin banyak, makin hemat.', tanda: 'Gratis ongkir', paket: [['1 botol', 'Rp 89.000', ['Isi 250 ml', 'Cukup sekitar satu bulan']], ['2 botol', 'Rp 165.000', ['Isi 2 × 250 ml', 'Gratis ongkir se-Jawa', 'Hemat Rp 13.000']], ['3 botol', 'Rp 235.000', ['Isi 3 × 250 ml', 'Gratis ongkir se-Jawa', 'Hemat Rp 32.000']]], gaya: { latar: 'lembut' } }),
			B.ulasanGeser({ gaya: { latar: 'latar' } }), B.garansi(), B.faq({ butir: [['Aman untuk kulit sensitif?', 'Tulis hasil uji atau nomor izin edar produkmu.'], ['Bagaimana cara pakainya?', 'Oleskan setelah mandi saat kulit masih sedikit basah.'], ['Berapa lama tahan disimpan?', 'Dua belas bulan setelah dibuka, simpan di tempat sejuk.']] }),
			B.kaki(o), B.bilah({ judul: 'Paket 2 botol Rp 165.000', aksi: wa('Halo, saya mau pesan paket 2 botol') })
		], temaBernama('Kebun')), wa: siram })
	},
	{
		kunci: 'gawai', nama: 'Gawai dan Aksesori', untuk: 'Iklan', jelas: 'Judul besar dan foto dominan untuk barang elektronik.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Fitur', 'keunggulan'], ['Harga', 'harga'], ['Tanya jawab', 'faq']], tombol: 'Beli', aksi: ke('harga') }),
			B.pembukaProduk({}),
			B.berjalan({ butir: ['Baterai 30 jam', 'Bluetooth 5.3', 'Garansi satu tahun', 'Kirim di hari yang sama'], pemisah: 'petir', gaya: { latar: 'teks', teks: 'latar' } }),
			B.keunggulan({ judul: 'Dibuat untuk dipakai seharian', kartu: false, kiri: true, butir: [['petir', 'Isi cepat', 'Sepuluh menit di kabel cukup untuk tiga jam.'], ['sorot', 'Peredam bising', 'Suara jalan dan kipas berkurang tanpa terasa menekan.'], ['alat', 'Bantalan bisa diganti', 'Suku cadang tersedia di toko kami.']], gaya: { latar: 'latar' } }),
			B.fotoTeks({ gambar: 'bekerja', judul: 'Rapat dari rumah, tetap terdengar jelas', teks: 'Dua mikrofon menangkap suaramu dan mengurangi suara sekitar.', poin: ['Tombol bisu di sisi kanan', 'Tersambung ke dua perangkat', 'Bisa dilipat, masuk tas kecil'], gaya: { latar: 'lembut' } }),
			B.harga({ judul: 'Pilih paket', paket: [['Unit saja', 'Rp 349.000', ['Kabel USB-C', 'Kantong kain']], ['Lengkap', 'Rp 429.000', ['Semua isi Unit saja', 'Kotak keras', 'Bantalan cadangan']]], gaya: { lebar: 'sempit' } }),
			B.faq({ gaya: { latar: 'lembut' } }), B.ajakan({ judul: 'Coba dulu di toko juga boleh', teks: 'Kirim pesan untuk janjian.', varian: 'isi', gaya: { latar: 'aksen', teks: 'teks' } }), B.kaki(o)
		], temaBernama('Lampu')), wa: siram })
	},
	{
		kunci: 'promo', nama: 'Promo Terbatas', untuk: 'Iklan', jelas: 'Hitung mundur, kupon, dan produk untuk flash sale atau hari raya.',
		buat: (o) => ({ ...halaman([
			B.pembukaFoto({ gambar: 'toko-baju', label: 'Tiga hari saja', judul: 'Diskon sampai 40% untuk semua kemeja', ukuran: 76, teks: 'Harga di bawah sudah harga promo. Selama persediaan ada.', tombol: 'Lihat produk promo', aksi: ke('produk'), gaya: { gelapWarna: '#2a0b08' } }),
			B.promo({}), B.produk({ judul: 'Yang sedang promo', kolom: 4, jumlah: 8, gaya: { latar: 'latar' } }),
			B.kupon({ judul: 'Potongan tambahan untuk pembeli baru' }),
			B.kartuLayanan({ judul: 'Belanja menurut kebutuhan', letak: 'atas', rasio: '4/5', butir: [['kemeja', 'Kemeja kerja', 'Bahan adem, tidak mudah kusut', ''], ['kaos-putih', 'Kaos polos', 'Katun 24s, delapan warna', ''], ['gaun', 'Linen harian', 'Potongan longgar', '']], aksi: ke('produk') }),
			B.langkah({ gaya: { latar: 'lembut' } }), B.faq({ butir: [['Sampai kapan promonya?', 'Sampai hitungan mundur di atas habis.'], ['Bisa tukar ukuran?', 'Bisa, maksimal tujuh hari dan label belum dilepas.'], ['Bisa digabung dengan kupon?', 'Satu kupon untuk satu pesanan.']] }), B.kaki(o), B.popup({})
		], temaBernama('Cabai')), wa: siram })
	},
	{
		kunci: 'kontak', nama: 'Kumpulkan Kontak', untuk: 'Iklan', jelas: 'Formulir langsung di layar pertama. Data masuk ke menu Leads.',
		buat: (o) => ({ ...halaman([
			B.pembukaForm({ judul: 'Rumah bersih, kamu tinggal pulang', teks: 'Isi formulir, petugas kami datang di jam yang kamu pilih.', poin: ['Petugas datang membawa alat sendiri', 'Harga tertulis sebelum mulai', 'Bayar setelah selesai'], judulForm: 'Minta jadwal dan harga', form: { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true, { isian: '08…' }), isian('Jenis pekerjaan', 'pilihan', true, { pilihan: 'Rumah\nKantor\nSetelah pindahan' })], tombol: 'Minta harga', catatan: 'Data hanya dipakai untuk menghubungi kamu.' } }),
			B.tab(), B.langkahFoto({ judul: 'Setelah formulir dikirim', gambar: 'bersih-jendela', butir: [['Menit 1', 'Kami hubungi', 'Lewat WhatsApp di jam kerja.'], ['Hari itu', 'Harga dikirim', 'Rincian tertulis menurut luas ruangan.'], ['Hari H', 'Petugas datang', 'Kamu periksa hasilnya sebelum bayar.']], gaya: { latar: 'lembut' } }),
			B.banding(), B.harga({ gaya: { latar: 'lembut' } }), B.testimoni({ gaya: { latar: 'latar' } }), B.faq({ gaya: { latar: 'lembut' }, butir: [['Berapa lama pengerjaannya?', 'Rumah dua kamar sekitar tiga jam dengan dua petugas.'], ['Apakah saya harus di rumah?', 'Cukup saat mulai dan saat pengecekan akhir.'], ['Bagaimana kalau kurang bersih?', 'Kabari dalam 24 jam, kami datang lagi tanpa biaya.']] }), B.kaki(o)
		], temaBernama('Bersih')), wa: siram })
	},
	{
		kunci: 'katalog', nama: 'Toko Pakaian', untuk: 'Toko', jelas: 'Etalase tenang yang tersambung ke stok dan toko online.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Koleksi', 'produk'], ['Bahan', 'layanan'], ['Lokasi', 'lokasi']], tombol: '' }),
			B.pembukaMinimal({ judul: 'Lemari yang isinya terpakai semua', gambar: 'toko-baju', teks: 'Potongan sederhana dan warna yang mudah dipadukan. Dijahit dalam jumlah kecil.', tombol: 'Lihat koleksi', aksi: ke('produk') }),
			B.produk({ judul: 'Koleksi kami', kiri: true, kolom: 4, jumlah: 8 }),
			B.kartuLayanan({ judul: 'Menurut bahan', kiri: true, letak: 'atas', rasio: '3/4', butir: [['gaun', 'Linen', 'Adem dan makin lembut', ''], ['kemeja', 'Katun', 'Tidak mudah kusut', ''], ['kaos-putih', 'Kaos', 'Tebal, tidak menerawang', '']], aksi: ke('produk'), gaya: { padAtas: 20 } }),
			B.kutipan({ teks: 'Lebih baik punya tujuh baju yang dipakai daripada tujuh puluh yang disimpan.', sumber: 'Nama pendiri', ikon: 'gunting', gaya: { latar: 'lembut' } }),
			B.fotoTeks({ gambar: 'kemeja', rasio: '4/5', sudut: 0, judul: 'Dijahit di kota sendiri', teks: 'Semua potongan dikerjakan penjahit rumahan yang kami kenal namanya.', poin: ['Ukuran S sampai XXL', 'Bisa minta pendekkan lengan', 'Tukar ukuran dalam tujuh hari'], balik: true }),
			B.lokasi({ gaya: { latar: 'lembut' } }), B.kakiLengkap(o)
		], temaBernama('Hitam')), wa: siram })
	},
	{
		kunci: 'kuliner', nama: 'Restoran', untuk: 'Kuliner', jelas: 'Foto satu layar, menu berharga, dan pemesanan meja.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Menu', 'menu'], ['Lokasi', 'lokasi']], tombol: 'Pesan meja', aksi: wa('Halo, saya mau pesan meja') }),
			B.pembukaFoto({ gambar: 'meja-makan', judul: 'Masakan rumah, disajikan pelan-pelan' }),
			B.fotoTumpuk({ gambar: ['hidangan', 'sate'], judul: 'Bumbu diulek setiap pagi', teks: 'Tidak ada bumbu instan di dapur kami. Karena itu menu bisa habis lebih cepat dari jam tutup.', kutipan: 'Resepnya dari ibu, takarannya masih pakai tangan.', sumber: 'Nama juru masak' }),
			B.daftarHarga({ gaya: { latar: 'lembut' } }), B.bento({ judul: 'Favorit tamu', foto: ['hidangan', 'nasi', 'sate', 'restoran'], butir: [['Piring berbagi', 'Untuk tiga sampai empat orang'], ['Nasi wajan', 'Disajikan langsung dari kompor'], ['Sate bakar arang', 'Tujuh tusuk per porsi'], ['Ruang makan', 'Muat rombongan 40 orang']] }),
			B.testimoni(), B.ajakanFoto({ gambar: 'restoran' }), B.lokasi(), B.kakiLengkap(o)
		], temaBernama('Bata')), wa: siram })
	},
	{
		kunci: 'kedai', nama: 'Kedai Mi dan Dimsum', untuk: 'Kuliner', jelas: 'Ceria dan padat. Cocok untuk warung, booth, dan pesan antar.',
		buat: (o) => ({ ...halaman([
			B.pembuka({ label: 'Buka jam 10.00–22.00', judul: 'Kuah panas untuk hari yang panjang', ukuran: 64, teks: 'Mi dibuat sendiri, kaldu direbus delapan jam, pedasnya kamu yang atur.', tombol: 'Pesan antar', aksi: wa('Halo, saya mau pesan antar'), ikon: 'whatsapp', gambar: 'mi-kuah', bentuk: 'lingkar', gaya: { bentukBawah: 'gelombang', tinggiBentuk: 60, padBawah: 130 } }),
			B.bento({}), B.berjalan({ butir: ['Pedas level 0 sampai 5', 'Bisa minta tanpa micin', 'Antar 5 km pertama gratis'], pemisah: 'makan', gaya: { latar: 'utama', teks: 'latar' } }),
			B.daftarHarga({ menu: [['Mi', ['Ramen ayam', 'Rp 32.000', 'Telur setengah matang'], ['Mi udang pedas', 'Rp 36.000', 'Level 0 sampai 5'], ['Mi goreng wajan', 'Rp 28.000']], ['Dimsum', ['Siomai ayam', 'Rp 18.000', 'Isi empat'], ['Hakau udang', 'Rp 22.000', 'Isi empat'], ['Lumpia kulit tahu', 'Rp 20.000', 'Isi tiga']]] }),
			B.langkah({ judul: 'Pesan antar', butir: [['Pilih menu', 'Lihat daftar di atas.'], ['Kirim lewat WhatsApp', 'Sertakan alamat dan level pedas.'], ['Tunggu di rumah', 'Kami kabari saat kurir jalan.']], gaya: { latar: 'lembut' } }), B.lokasi(), B.kaki(o)
		], temaBernama('Dapur')), wa: siram })
	},
	{
		kunci: 'kopi', nama: 'Kedai Kopi', untuk: 'Kuliner', jelas: 'Kolase foto, cerita sangrai, dan jual biji kopi.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Cerita', 'cerita'], ['Biji kopi', 'produk'], ['Kedai', 'lokasi']], tombol: '' }),
			B.pembukaKolase({ judul: 'Kopi yang ditunggu, bukan diburu', teks: 'Seduh manual, camilan panggang pagi, dan kursi yang boleh diduduki lama.', tombol: 'Lihat biji kopi', aksi: ke('produk'), gambar: ['kopi', 'biji-kopi', 'roti'] }),
			(() => { const b = B.fotoTeks({ gambar: 'kopi-bersama', balik: true }); b.jangkar = 'cerita'; return b; })(),
			B.produkGeser({ judul: 'Bawa pulang bijinya' }), B.galeriMozaik({ judul: 'Suasana kedai', gambar: ['kafe', 'kopi', 'kopi-bersama', 'roti', 'kue-cokelat'] }), B.fotoPenuh({ gambar: 'kafe', judul: 'Sewa kedai untuk acara kecil', teks: 'Muat 30 orang, sudah termasuk mesin suara dan dua barista.', tombol: 'Tanya tanggal' }), B.lokasi(), B.kakiLengkap(o)
		], { ...temaBernama('Krem'), utama: '#3f2a1d', aksen: '#b8602f', lembut: '#f1ece6', latar: '#ffffff', fontJudul: 'DM Serif Display', sudut: 12 }), wa: siram })
	},
	{
		kunci: 'kue', nama: 'Kue Pesanan', untuk: 'Kuliner', jelas: 'Contoh kue, ukuran dan harga, lalu formulir pesanan.',
		buat: (o) => ({ ...halaman([
			B.pembukaBelah({ label: 'Pesan paling lambat tiga hari sebelumnya', judul: 'Kue ulang tahun yang memang enak', teks: 'Krim ringan, tidak terlalu manis, dan dihias sesuai cerita yang kamu kirim.', tombol: 'Pesan kue', aksi: ke('form'), gambar: 'kue-ulang-tahun' }),
			B.kartuLayanan({ judul: 'Pilih dasar kue', letak: 'kotak', butir: [['kue-cokelat', 'Cokelat pekat', 'Mulai Rp 250.000 untuk diameter 18 cm.'], ['kue-ulang-tahun', 'Vanila bertingkat', 'Mulai Rp 380.000 untuk dua tingkat.'], ['roti', 'Roti manis', 'Mulai Rp 120.000 per dua lusin.']] }),
			B.langkah({ judul: 'Cara memesan', butir: [['Kirim ide', 'Foto contoh, tema, dan jumlah tamu.'], ['Setujui gambar', 'Kami kirim sketsa dan harga.'], ['Terima kue', 'Diantar atau diambil di dapur kami.']], gaya: { latar: 'lembut' } }),
			B.galeri({ judul: 'Baru keluar dari dapur', gambar: ['kue-cokelat', 'kue-ulang-tahun', 'roti'], kolom: 3 }), B.testimoni(),
			B.formulir({ judul: 'Ceritakan acaranya', form: { kolom: [isian('Nama', 'nama', true, { separuh: true }), isian('Nomor WhatsApp', 'telepon', true, { separuh: true, isian: '08…' }), isian('Tanggal acara', 'tanggal', true, { separuh: true }), isian('Jumlah tamu', 'teks', false, { separuh: true }), isian('Rasa', 'radio', true, { pilihan: 'Cokelat\nVanila\nCampur' }), isian('Tema atau tulisan', 'panjang')], tombol: 'Kirim pesanan' }, gaya: { latar: 'latar' } }), B.kaki(o)
		], temaBernama('Gula')), wa: siram })
	},
	{
		kunci: 'jasa', nama: 'Jasa Interior', untuk: 'Jasa', jelas: 'Judul besar, portofolio, dan tahapan kerja. Cocok untuk arsitek dan kontraktor.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Karya', 'galeri'], ['Cara kerja', 'keunggulan'], ['Kontak', 'form']], tombol: '' }), B.pembukaMinimal({}),
			B.keunggulanSamping({ judul: 'Satu tim dari gambar sampai kunci', teks: 'Kamu cukup bicara dengan satu orang.', butir: [['kunci', 'Anggaran dikunci di awal', 'Perubahan harga hanya terjadi kalau kamu yang meminta.'], ['kalender', 'Jadwal mingguan', 'Laporan foto setiap Jumat sore.'], ['alat', 'Tukang tetap', 'Orang yang sama dari awal sampai selesai.'], ['perisai', 'Garansi enam bulan', 'Engsel lepas atau cat mengelupas, kami datang.']] }),
			B.galeriMozaik({ judul: 'Karya terpilih', gambar: ['ruang-tamu', 'kantor', 'ruang-keluarga', 'lorong-kantor', 'ruang-santai'] }), B.langkahFoto({ gaya: { latar: 'lembut' } }), B.banding(), B.harga({ judul: 'Biaya desain', sub: 'Belum termasuk pembangunan.', paket: [['Konsultasi', 'Rp 500.000', ['Kunjungan 90 menit', 'Catatan saran tertulis']], ['Desain', 'Rp 150.000', ['Denah dan gambar 3D', 'Daftar bahan dan harga', 'Tiga kali perbaikan'], '/m²'], ['Desain dan bangun', 'Sesuai luas', ['Semua isi Desain', 'Pengawasan harian']]] }),
			B.formulir({ judul: 'Ceritakan ruanganmu' }), B.kakiLengkap(o)
		], temaBernama('Laut')), wa: siram })
	},
	{
		kunci: 'salon', nama: 'Barbershop dan Salon', untuk: 'Kecantikan', jelas: 'Gaya hitam putih, daftar harga, dan janji temu.',
		buat: (o) => ({ ...halaman([
			B.pembukaFoto({ gambar: 'cukur', judul: 'Cukur rapi, tanpa antre', ukuran: 88, teks: 'Pilih jam, datang, duduk. Selesai dalam 45 menit.', tombol: 'Pilih jam', aksi: ke('form'), varian: 'aksen' }),
			B.daftarHarga({ judul: 'Harga', menu: [['Rambut', ['Potong rambut', 'Rp 60.000', 'Termasuk cuci dan pijat'], ['Potong anak', 'Rp 45.000', 'Di bawah 10 tahun'], ['Pewarnaan', 'Rp 180.000', 'Mulai dari']], ['Janggut dan wajah', ['Cukur handuk panas', 'Rp 50.000'], ['Rapikan janggut', 'Rp 35.000'], ['Masker wajah', 'Rp 70.000', '30 menit']]] }),
			B.fotoPenuh({ gambar: 'salon', judul: 'Enam kursi, enam tukang cukur', teks: 'Kamu bisa minta orang yang sama tiap datang.', tombol: '' }), B.tim({ judul: 'Pilih penatamu', sub: '', butir: [['cukur', 'Nama', 'Cukur dan janggut'], ['tata-rambut', 'Nama', 'Potong dan pewarnaan']] }), B.testimoni(),
			B.formulirFoto({ gambar: 'tata-rambut' }), B.lokasi(), B.kaki(o)
		], temaBernama('Studio')), wa: siram })
	},
	{
		kunci: 'klinik', nama: 'Klinik', untuk: 'Kesehatan', jelas: 'Layanan, dokter, dan janji temu dengan tampilan bersih.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Layanan', 'layanan'], ['Tanya jawab', 'faq'], ['Lokasi', 'lokasi']], tombol: 'Buat janji', aksi: ke('form') }),
			B.pembuka({ label: 'Senin sampai Sabtu', judul: 'Periksa gigi tanpa rasa cemas', teks: 'Dokter menjelaskan tiap langkah dan biayanya sebelum mulai.', tombol: 'Buat janji temu', aksi: ke('form'), gambar: 'klinik', rasio: '4/3', bentuk: 'daun', poin: ['Tulis metode bayar dan asuransi yang diterima'] }),
			B.kartuLayanan({ letak: 'kotak', butir: [['klinik', 'Pemeriksaan rutin', 'Cek menyeluruh dan pembersihan karang.'], ['dokter', 'Konsultasi', 'Bahas keluhan dan pilihan perawatan.'], ['sarung-tangan', 'Perawatan anak', 'Ruang khusus dan waktu lebih panjang.']], aksi: ke('form') }),
			B.keunggulanSamping({ judul: 'Yang kami jaga setiap hari', teks: 'Aturan sederhana yang berlaku untuk semua pasien.', gaya: { latar: 'lembut' }, butir: [['perisai', 'Alat steril', 'Dibuka di depanmu dari kemasan tertutup.'], ['dompet', 'Biaya di awal', 'Rincian tertulis sebelum tindakan.'], ['jam', 'Sesuai jam janji', 'Kami beri jeda antarpasien.'], ['pesan', 'Bisa bertanya setelahnya', 'Lewat WhatsApp klinik.']] }),
			B.fotoTeks({ gambar: 'dokter', judul: 'Kenalan dengan dokternya', teks: 'Tulis nama, gelar, dan nomor izin praktik dokter di klinikmu.', poin: ['Jadwal praktik', 'Bidang keahlian', 'Bahasa yang dikuasai'] }),
			B.faq({ gaya: { latar: 'lembut' }, butir: [['Apakah harus buat janji?', 'Sebaiknya iya, supaya tidak menunggu. Datang langsung tetap dilayani kalau ada jeda.'], ['Berapa biaya pemeriksaan?', 'Tulis biaya pemeriksaan pertama dan apa saja yang termasuk.'], ['Apa yang perlu dibawa?', 'KTP dan hasil pemeriksaan sebelumnya kalau ada.'], ['Bisa pindah jadwal?', 'Bisa, kabari paling lambat tiga jam sebelumnya.']] }), B.formulirFoto({ gambar: 'sarung-tangan', gaya: { latar: 'latar' } }), B.lokasi(), B.kakiLengkap(o)
		], temaBernama('Bersih')), wa: siram })
	},
	{
		kunci: 'gym', nama: 'Gym dan Kelas Olahraga', untuk: 'Kesehatan', jelas: 'Gelap dan tegas, dengan jadwal kelas dan paket anggota.',
		buat: (o) => ({ ...halaman([
			B.pembukaFoto({ gambar: 'angkat-beban', judul: 'Angkat lebih berat dari kemarin', ukuran: 104, teks: 'Pelatih mendampingi tiga latihan pertama. Coba dulu satu hari.', tombol: 'Coba satu hari', aksi: ke('form') }),
			B.berjalan({ butir: ['Buka 05.00–23.00', 'Pelatih bersertifikat', 'Loker dan kamar mandi', 'Parkir luas'], pemisah: 'petir', gaya: { latar: 'utama', teks: 'latar' } }),
			B.kartuLayanan({ judul: 'Pilih latihanmu', letak: 'atas', rasio: '3/4', aksi: ke('jadwal'), butir: [['gym', 'Beban', 'Alat lengkap, bebas pakai', ''], ['yoga', 'Kelas bersama', 'Dua belas orang per kelas', ''], ['latihan', 'Lantai dan inti', 'Tiga puluh menit', '']] }),
			B.jadwal({ judul: 'Jadwal kelas', teks: 'Datang sepuluh menit sebelum mulai.', butir: [['06.00', 'Kekuatan dasar', 'Senin, Rabu, Jumat'], ['17.30', 'Kelas bersama', 'Selasa dan Kamis'], ['19.00', 'Peregangan', 'Setiap hari kerja']] }),
			B.harga({ judul: 'Jadi anggota', sub: 'Bisa berhenti kapan saja.', paket: [['Harian', 'Rp 35.000', ['Satu kali masuk', 'Pinjam loker']], ['Bulanan', 'Rp 275.000', ['Masuk bebas', 'Semua kelas', 'Tiga latihan dengan pelatih'], '/bulan'], ['Tahunan', 'Rp 2.500.000', ['Semua isi Bulanan', 'Boleh cuti satu bulan'], '/tahun']], gaya: { latar: 'lembut' } }), B.formulir({ judul: 'Ambil latihan percobaan', gaya: { latar: 'latar' }, form: { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true, { isian: '08…' }), isian('Tujuan latihan', 'banyak', false, { pilihan: 'Turun berat badan\nBentuk otot\nLebih bugar' })], tombol: 'Daftar percobaan' } }), B.lokasi({ gaya: { latar: 'lembut' } }), B.kaki({ ...o, gaya: { latar: 'latar', teks: 'teks' } })
		], temaBernama('Arang')), wa: siram })
	},
	{
		kunci: 'bengkel', nama: 'Bengkel dan Otomotif', untuk: 'Jasa', jelas: 'Paket servis, harga, dan pemesanan jadwal.',
		buat: (o) => ({ ...halaman([
			B.pembukaFoto({ gambar: 'mobil', judul: 'Servis selesai hari itu juga', ukuran: 80, teks: 'Biaya disepakati sebelum mesin dibuka. Suku cadang lama dikembalikan kepadamu.', tombol: 'Pesan jadwal servis', aksi: ke('form'), gaya: { gelap: 70 } }),
			B.keunggulan({ judul: 'Aturan bengkel kami', kiri: true, butir: [['dompet', 'Harga dulu, kerja kemudian', 'Tidak ada tambahan tanpa persetujuanmu.'], ['kamera', 'Ada fotonya', 'Setiap bagian yang diganti kami foto.'], ['perisai', 'Garansi servis', 'Tiga puluh hari atau 1.000 km.']] }),
			B.fotoTeks({ gambar: 'mesin', sudut: 0, judul: 'Diperiksa 24 titik', teks: 'Hasilnya dikirim sebagai daftar, lengkap dengan mana yang mendesak dan mana yang bisa ditunda.', poin: ['Rem, kaki-kaki, dan ban', 'Oli, filter, dan busi', 'Aki dan kelistrikan'] }),
			B.harga({ judul: 'Paket servis', sub: 'Untuk mobil penumpang sampai 1.500 cc.', paket: [['Ringan', 'Rp 250.000', ['Cek 24 titik', 'Bersihkan filter']], ['Berkala', 'Rp 550.000', ['Semua isi Ringan', 'Ganti oli dan filter', 'Setel rem']], ['Besar', 'Rp 1.200.000', ['Semua isi Berkala', 'Ganti busi', 'Kuras cairan']]], gaya: { latar: 'lembut' } }), B.faq({ butir: [['Berapa lama servis berkala?', 'Sekitar dua jam. Kamu bisa menunggu atau ditinggal.'], ['Boleh bawa oli sendiri?', 'Boleh, biaya jasanya tetap sama.'], ['Merek apa saja yang ditangani?', 'Tulis merek mobil yang sanggup kamu kerjakan.'], ['Bisa panggil ke rumah?', 'Bisa untuk aki dan ban, dalam jarak 10 km.']] }), B.formulirFoto({ gambar: 'mesin', judul: 'Pesan jadwal servis', form: { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true, { isian: '08…' }), isian('Merek dan tahun mobil', 'teks', true), isian('Tanggal', 'tanggal', true)], tombol: 'Pesan jadwal' } }), B.lokasi(), B.kaki(o)
		], temaBernama('Baja')), wa: siram })
	},
	{
		kunci: 'acara', nama: 'Seminar dan Webinar', untuk: 'Acara', jelas: 'Hitung mundur, susunan acara, pembicara, dan pendaftaran.',
		buat: (o) => halaman([
			B.pembukaFoto({ gambar: 'panggung', label: 'Tulis tanggal dan tempat', judul: 'Satu hari untuk belajar jualan lewat video', ukuran: 68, teks: 'Praktik langsung dengan produkmu sendiri. Pulang membawa tiga video siap tayang.', tombol: 'Ambil kursi', aksi: ke('form'), gaya: { gelapArah: 'bawah', gelap: 92, gelapWarna: 'latar' } }),
			B.promo({ judul: 'Pendaftaran ditutup dalam', gaya: { latar: 'lembut', teks: 'teks' } }), B.keunggulan({ judul: 'Yang kamu bawa pulang', kartu: false, butir: [['kamera', 'Tiga video jadi', 'Direkam dan disunting di tempat.'], ['buku', 'Buku catatan', 'Susunan naskah yang bisa dipakai ulang.'], ['orang', 'Teman seperjuangan', 'Grup diskusi setelah acara.']], gaya: { latar: 'latar' } }), B.jadwal({}), B.tim({ judul: 'Pembicara', sub: '', butir: [['mikrofon', 'Nama pembicara', 'Pekerjaan dan pengalaman'], ['presentasi', 'Nama pembicara', 'Pekerjaan dan pengalaman'], ['mentor', 'Nama pembicara', 'Pekerjaan dan pengalaman']] }),
			B.kemajuan({ judul: 'Kursi yang sudah terisi', gaya: { latar: 'lembut' } }), B.formulir({ judul: 'Ambil kursimu', teks: 'Tiket dan petunjuk lokasi dikirim lewat WhatsApp.', form: { kolom: [isian('Nama lengkap', 'nama', true), isian('Email', 'email', true, { separuh: true }), isian('Nomor WhatsApp', 'telepon', true, { separuh: true, isian: '08…' }), isian('Pilih kelas', 'radio', true, { pilihan: 'Kelas pagi\nKelas sore' })], tombol: 'Daftar', sukses: 'Pendaftaran diterima. Detail acara kami kirim lewat WhatsApp.' }, gaya: { latar: 'latar' } }), B.faq({ gaya: { latar: 'lembut' }, butir: [['Apakah ada rekaman?', 'Ada, dikirim tiga hari setelah acara.'], ['Harus bawa apa?', 'HP yang bisa merekam dan satu produk.'], ['Bisa diwakilkan?', 'Bisa, kabari kami sehari sebelumnya.']] }), B.kaki({ ...o, gaya: { latar: 'latar', teks: 'teks' } })
		], temaBernama('Panggung'))
	},
	{
		kunci: 'kursus', nama: 'Kursus dan Bimbel', untuk: 'Pendidikan', jelas: 'Materi, jadwal, biaya, dan pendaftaran murid.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Materi', 'keunggulan'], ['Biaya', 'biaya'], ['Daftar', 'form']], tombol: '' }),
			B.pembuka({ label: 'Kelas baru tiap awal bulan', judul: 'Belajar pelan, paham betul', teks: 'Satu kelas paling banyak delapan murid, jadi tiap pertanyaan sempat dijawab.', tombol: 'Daftar kelas percobaan', aksi: ke('form'), gambar: 'mentor', rasio: '4/3', gaya: { pola: 'titik' } }),
			B.keunggulanSamping({ judul: 'Materi tiga bulan', teks: 'Disusun dari dasar. Tidak perlu pengalaman.', butir: [['buku', 'Bulan pertama', 'Dasar dan kebiasaan belajar.'], ['laptop', 'Bulan kedua', 'Latihan dari soal nyata.'], ['target', 'Bulan ketiga', 'Proyek akhir yang bisa dipamerkan.'], ['medali', 'Sertifikat', 'Diberikan setelah proyek selesai.']].map((x) => (x[0] === 'laptop' ? ['alat', x[1], x[2]] : x)) }),
			B.fotoPenuh({ gambar: 'kelas', judul: 'Lihat dulu suasananya', teks: 'Orang tua boleh ikut duduk di kelas percobaan.', tombol: 'Tanya jadwal' }), B.tabel({ judul: 'Kelas mana yang cocok?', kepala: 'Isi kelas | Reguler | Privat', baris: ['Jumlah murid | 8 orang | 1 orang', 'Jadwal bisa dipilih | tidak | ya', 'Laporan bulanan | ya | ya', 'Biaya per bulan | Rp 350.000 | Rp 900.000'], gaya: { latar: 'latar' } }), B.ulasanGeser(),
			B.formulir({ judul: 'Daftar kelas percobaan', gaya: { latar: 'latar' } }), B.kakiLengkap(o)
		], temaBernama('Langit')), wa: siram })
	},
	{
		kunci: 'properti', nama: 'Properti', untuk: 'Properti', jelas: 'Unit, spesifikasi, galeri, dan jadwal survei.',
		buat: (o) => ({ ...halaman([
			B.pembukaFoto({ gambar: 'rumah', judul: 'Rumah dua lantai di tepi hutan kota', ukuran: 70, teks: 'Mulai Rp 1,2 miliar. Tersisa beberapa unit, tulis jumlah sebenarnya di sini.', tombol: 'Jadwalkan survei', aksi: ke('form'), varian: 'aksen' }),
			B.angka({ butir: [['3', 'Kamar tidur'], ['2', 'Kamar mandi'], ['90 m²', 'Luas bangunan'], ['105 m²', 'Luas tanah']], gaya: { latar: 'lembut' } }),
			B.fotoTeks({ gambar: 'ruang-tamu', rasio: '4/5', sudut: 0, judul: 'Ruang tengah yang tembus ke taman', teks: 'Pintu geser setinggi tiga meter membuat udara mengalir tanpa pendingin.', poin: ['Lantai kayu dan granit', 'Dapur terbuka', 'Garasi dua mobil'], balik: true }), B.galeriMozaik({ judul: 'Berkeliling rumah' }),
			B.daftarHarga({ judul: 'Yang ada di sekitar', menu: [['Sehari-hari', ['Pasar segar', '5 menit'], ['Sekolah dasar', '7 menit'], ['Rumah sakit', '12 menit']], ['Perjalanan', ['Gerbang tol', '8 menit'], ['Stasiun', '15 menit'], ['Pusat kota', '20 menit']]], gaya: { latar: 'lembut' } }), B.lokasi({ judul: 'Lokasi', jam: ['Survei setiap hari, 09.00–16.00'] }), B.formulirFoto({ gambar: 'rumah-kayu', judul: 'Jadwalkan survei' }), B.kaki(o)
		], temaBernama('Hitam')), wa: siram })
	},
	{
		kunci: 'pernikahan', nama: 'Jasa Pernikahan', untuk: 'Jasa', jelas: 'Lembut dan berjarak, dengan galeri geser dan paket.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Galeri', 'galeri'], ['Paket', 'harga'], ['Kontak', 'form']], tombol: '' }),
			B.pembukaKolase({ judul: 'Hari besar yang terasa tenang', ukuran: 72, teks: 'Kami mengurus hal kecilnya, dari bunga meja sampai urutan foto keluarga.', tombol: 'Ceritakan rencanamu', aksi: ke('form'), gambar: ['pengantin', 'cincin', 'meja-pesta'], gaya: { latar: 'latar' } }),
			B.kutipan({ teks: 'Tamu mengingat suasana, bukan jadwal. Jadwal biar kami yang pegang.', sumber: 'Nama pendiri', gaya: { latar: 'lembut' } }), B.galeriGeser({ judul: 'Dari acara yang kami tangani' }), B.langkah({ judul: 'Enam bulan sebelum hari H', butir: [['Bertemu', 'Kita bicarakan suasana dan jumlah tamu.'], ['Menyusun', 'Pilih tempat, bunga, dan hidangan.'], ['Merayakan', 'Tim kami hadir sejak subuh.']], gaya: { latar: 'latar' } }),
			B.harga({ judul: 'Paket', paket: [['Intim', 'Rp 25 juta', ['Sampai 100 tamu', 'Dekorasi dan bunga', 'Dua koordinator']], ['Lengkap', 'Rp 60 juta', ['Sampai 300 tamu', 'Dekorasi, hidangan, foto', 'Lima koordinator']]], gaya: { lebar: 'sempit', latar: 'lembut' } }), B.ajakanFoto({ gambar: 'meja-pesta', judul: 'Tanggalmu masih kosong?', teks: 'Kami hanya menangani satu acara setiap akhir pekan.', tombol: 'Cek tanggal', aksi: ke('form') }), B.formulir({ judul: 'Ceritakan rencanamu', gaya: { latar: 'latar' } }), B.kakiLengkap(o)
		], temaBernama('Janji')), wa: siram })
	},
	{
		kunci: 'wisata', nama: 'Wisata dan Penginapan', untuk: 'Wisata', jelas: 'Foto lebar, paket perjalanan, dan jadwal harian.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Tujuan', 'layanan'], ['Jadwal', 'jadwal'], ['Isi paket', 'biaya']], tombol: 'Tanya tanggal' }),
			B.pembukaFoto({ gambar: 'danau', judul: 'Tiga hari tanpa sinyal, tanpa rapat', teks: 'Perjalanan rombongan kecil dengan pemandu yang lahir di sana.', tombol: 'Lihat tujuan', aksi: ke('layanan'), varian: 'aksen', gaya: { bentukBawah: 'gelombang', tinggiBentuk: 70, gelap: 72 } }),
			B.kartuLayanan({ judul: 'Berangkat bulan ini', letak: 'atas', rasio: '3/4', butir: [['bali', 'Danau dan pura', '3 hari, mulai Rp 1.850.000', ''], ['pantai', 'Pantai timur', '2 hari, mulai Rp 950.000', ''], ['danau', 'Lembah dan perahu', '4 hari, mulai Rp 2.400.000', '']], aksi: ke('form') }),
			B.jadwal({ judul: 'Seperti apa harinya', teks: 'Contoh perjalanan dua hari.', butir: [['05.30', 'Matahari terbit', 'Kopi hangat di tepi pantai.'], ['09.00', 'Berperahu', 'Pelampung untuk semua peserta.'], ['12.00', 'Makan siang', 'Ikan bakar di rumah warga.'], ['16.00', 'Waktu bebas', 'Tidur siang juga termasuk acara.']] }),
			B.fotoPenuh({}), B.tabel({ judul: 'Sudah termasuk', kepala: 'Isi paket | Hemat | Lengkap', baris: ['Penginapan | ya | ya', 'Makan tiga kali | tidak | ya', 'Jemput di stasiun | tidak | ya', 'Pemandu | ya | ya'], gaya: { latar: 'latar' } }), B.formulir({ judul: 'Tanya tanggal dan harga', form: { kolom: [isian('Nama', 'nama', true, { separuh: true }), isian('Nomor WhatsApp', 'telepon', true, { separuh: true, isian: '08…' }), isian('Rencana tanggal', 'tanggal', false, { separuh: true }), isian('Jumlah orang', 'teks', false, { separuh: true })], tombol: 'Tanya sekarang' } }), B.kakiLengkap(o)
		], temaBernama('Samudra')), wa: siram })
	},
	{
		kunci: 'bio', nama: 'Tautan Bio', untuk: 'Media sosial', jelas: 'Kumpulan tautan untuk bio Instagram dan TikTok.',
		buat: (o) => halaman([bagian([kolom([
			el('gambar', { src: urlFoto('kopi'), rasio: '1/1', alt: '' }, { lebar: 116, bentuk: 'lingkar', rata: 'center' }), polos(el('judul', { html: o?.nama || 'Nama Usaha', tag: 'h1' }, { ukuran: 30, rata: 'center' })), el('teks', { html: 'Kopi dan roti panggang, buka sampai malam' }, { rata: 'center', marBawah: 10 }),
			polos(el('tombol', { teks: 'Belanja di toko online', aksi: { jenis: 'toko', nilai: '', pesan: '' }, penuh: true, ikon: 'tas' }, { latar: 'latar', warna: 'teks' })), polos(el('tombol', { teks: 'Chat WhatsApp', aksi: wa('Halo, saya mau tanya'), penuh: true, ikon: 'whatsapp' }, { latar: 'latar', warna: 'teks' })), polos(el('tombol', { teks: 'Lihat lokasi', aksi: { jenis: 'url', nilai: '', pesan: '' }, penuh: true, ikon: 'lokasi' }, { latar: 'latar', warna: 'teks' })), polos(el('sosial', {}, { rata: 'center', marAtas: 16 }))
		], 12, { jarak: 14 })], { lebar: 'kecil', padAtas: 80, padBawah: 80, layar: true, gambar: urlFoto('biji-kopi'), latar: '#1d1512', teks: '#ffffff', gelap: 72, gelapWarna: '#1d1512' }, { nama: 'Tautan' })], temaBernama('Krem'))
	},
	{
		kunci: 'segera', nama: 'Segera Hadir', untuk: 'Peluncuran', jelas: 'Kumpulkan daftar tunggu sebelum produk dirilis.',
		buat: (o) => halaman([bagian([
			kolom([el('lencana', { teks: 'Segera hadir' }), el('judul', { html: 'Sesuatu yang kecil dan berguna sedang disiapkan', tag: 'h1' }, { ukuran: 58 }), el('teks', { html: 'Tinggalkan nomormu. Yang mendaftar dapat kabar dan harga perdana lebih dulu.' }, { ukuran: 18, lebar: 460 }), polos(el('hitung', {})), polos(el('formulir', { kolom: [isian('Nama', 'nama', true, { separuh: true }), isian('Nomor WhatsApp', 'telepon', true, { separuh: true, isian: '08…' })], tombol: 'Kabari saya', sukses: 'Tercatat. Kami kabari saat rilis.' }, { lebar: 480 }))], 6, { padY: 80, padYHp: 48, tegak: 'center', jarak: 24 }),
			kolom([], 6, { gambar: urlFoto('kamera'), tinggi: 640, tinggiHp: 300 })
		], { lebar: 'tepi', padAtas: 0, padBawah: 0, padAtasHp: 0, padBawahHp: 0, jarak: 0, tegak: 'stretch', latar: 'lembut', layar: true }, { nama: 'Segera hadir', jangkar: 'form' }), B.kaki(o)], temaBernama('Lampu'))
	}
];

/** Urutan kategori di galeri template. */
export const KATEGORI = ['Iklan', 'Toko', 'Kuliner', 'Jasa', 'Kecantikan', 'Kesehatan', 'Pendidikan', 'Acara', 'Properti', 'Wisata', 'Komunitas', 'Media sosial', 'Peluncuran'];
const SEMUA = [...DASAR, ...IKLAN, ...TOKO, ...KULINER, ...JASA, ...PERAWATAN, ...ACARA];

/** @type {import('./template/alat.js').Template[]} */
export const TEMPLATE = [
	...KATEGORI.flatMap((k) => SEMUA.filter((t) => t.untuk === k)),
	{ kunci: 'kosong', nama: 'Halaman Kosong', untuk: 'Bebas', jelas: 'Mulai dari nol, susun sendiri.', buat: () => halaman([]) }
];

/** Nama template lama di database dan aplikasi HP → template baru */
/** @type {Record<string, string>} */
const PADANAN = { promo: 'promo', leadgen: 'kontak', 'lead-gen': 'kontak', catalog: 'katalog', portfolio: 'jasa', minimal: 'jasa', luxury: 'iklan-produk', event: 'acara', seasonal: 'promo', webinar: 'acara', restaurant: 'kuliner', 'promo-ramadhan': 'promo', 'product-launch': 'iklan-produk' };

/** @param {string | null | undefined} kunci */
export const cariTemplate = (kunci) => TEMPLATE.find((t) => t.kunci === kunci) || TEMPLATE.find((t) => t.kunci === PADANAN[String(kunci)]) || null;

/** @param {string} kunci @param {string} [nama] nama usaha */
export function dokumenTemplate(kunci, nama = '') {
	const t = cariTemplate(kunci) || TEMPLATE.find((x) => x.kunci === 'kontak') || TEMPLATE[0];
	return t.buat(nama ? { nama: lolosHtml(nama) } : {});
}
