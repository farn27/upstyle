/** Template halaman. buat({ nama }) menghasilkan dokumen baru dengan nama usaha pengguna. */
import { bagian, elemen as el, halaman, kolom } from './model.js';
import { B } from './blok.js';
import { temaBernama } from './tema.js';
import { lolosHtml } from './alat.js';

const isian = (/** @type {string} */ label, /** @type {string} */ jenis, wajib = false, /** @type {any} */ lain = {}) => ({ label, jenis, wajib, isian: '', pilihan: '', ...lain });
const wa = (/** @type {string} */ pesan) => ({ jenis: 'wa', nilai: '', pesan });
const ke = (/** @type {string} */ nilai) => ({ jenis: 'jangkar', nilai, pesan: '' });
const siram = { mengambang: true, nomor: '', pesan: 'Halo, saya lihat halamanmu dan mau tanya' };

/** @type {{ kunci: string, nama: string, untuk: string, jelas: string, buat: (o?: { nama?: string }) => any }[]} */
export const TEMPLATE = [
	{
		kunci: 'iklan-produk', nama: 'Satu Produk', untuk: 'Iklan', jelas: 'Satu produk, satu tombol. Cocok untuk iklan Meta, TikTok, dan Google.',
		buat: (o) => ({ ...halaman([
			B.pembuka({ label: 'Tulis penawaran utama', judul: 'Kulit terasa lembap dari pagi sampai malam', teks: 'Ganti dengan manfaat utama produkmu. Tulis untuk siapa produk ini dan kapan dipakai.', tombol: 'Pesan lewat WhatsApp', ikon: 'whatsapp', aksi: wa('Halo, saya mau pesan produknya'), poin: ['Cara bayar yang tersedia', 'Jangkauan pengiriman'], gambar: '/lp-contoh/produk.svg' }),
			B.keunggulan({ judul: 'Yang membuatnya berbeda', kartu: false, butir: [['daun', 'Bahan', 'Sebutkan bahan utama dan fungsinya.'], ['perisai', 'Keamanan', 'Tulis izin edar atau sertifikat yang kamu punya.'], ['jam', 'Pemakaian', 'Jelaskan cara pakai dalam satu kalimat.']] }),
			B.fotoTeks({ gambar: '/lp-contoh/produk.svg', judul: 'Jawab keraguan terbesar pembeli', gaya: { latar: 'lembut' } }), B.testimoni({ gaya: { latar: 'latar' } }),
			B.harga({ judul: 'Pilih isi paket', sub: 'Tulis syarat promo dengan jelas di sini.', paket: [['1 botol', 'Rp 89.000', ['Isi 100 ml']], ['2 botol', 'Rp 165.000', ['Isi 2 × 100 ml']], ['3 botol', 'Rp 235.000', ['Isi 3 × 100 ml']]], gaya: { latar: 'lembut' } }),
			B.faq(), B.ajakan({ judul: 'Masih ragu? Tanya dulu juga boleh' }), B.kaki(o)
		], temaBernama('Krem')), wa: siram })
	},
	{
		kunci: 'promo', nama: 'Promo Terbatas', untuk: 'Iklan', jelas: 'Hitung mundur dan daftar produk untuk flash sale atau hari raya.',
		buat: (o) => ({ ...halaman([
			B.pembukaTengah({ label: 'Berlaku sampai tanggal promo', labelGaya: { latar: '#ffffff', warna: 'utama' }, judul: 'Diskon akhir pekan untuk produk pilihan', teks: 'Tulis besar diskon dan syaratnya dengan jujur supaya pembeli percaya.', sebelumTombol: [el('hitung', {}, { rata: 'center' })], tombol: 'Lihat produk promo', aksi: ke('produk'), varian: 'aksen' }),
			B.produk({ judul: 'Produk promo', kolom: 3, gaya: { latar: 'latar' } }), B.langkah({ gaya: { latar: 'lembut' } }), B.faq(), B.ajakan({ judul: 'Pesan sebelum promo berakhir', aksi: wa('Halo, saya mau pesan produk promo') }), B.kaki(o)
		], temaBernama('Cabai')), wa: siram })
	},
	{
		kunci: 'kontak', nama: 'Kumpulkan Kontak', untuk: 'Iklan', jelas: 'Formulir langsung di atas. Data masuk ke menu Leads.',
		buat: (o) => halaman([
			bagian([
				kolom([el('lencana', { teks: 'Gratis konsultasi' }), el('judul', { html: 'Dapatkan penawaran sesuai kebutuhanmu', tag: 'h1' }, { ukuran: 50 }), el('teks', { html: 'Ceritakan kebutuhanmu lewat formulir. Kami hubungi kembali di jam kerja.' }, { ukuran: 18 }), el('daftar', { butir: [{ teks: 'Tanpa biaya konsultasi' }, { teks: 'Tulis janji waktu balasan yang sanggup kamu penuhi' }] })], 6),
				kolom([el('judul', { html: 'Isi data singkat', tag: 'h2' }, { ukuran: 24 }), el('formulir', { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true, { isian: '08…' }), isian('Kebutuhan', 'pilihan', true, { pilihan: 'Pilihan 1\nPilihan 2\nPilihan 3' })], tombol: 'Minta penawaran', catatan: 'Data hanya dipakai untuk menghubungi kamu.' })], 6, { latar: 'latar', padX: 30, padY: 30, sudut: 18, bayang: 2 })
			], { latar: 'lembut', padAtas: 88, padBawah: 96, tegak: 'center', jarak: 56 }, { jangkar: 'form' }),
			B.keunggulan({ judul: 'Yang kamu dapatkan' }), B.langkah({ judul: 'Setelah mengisi formulir', butir: [['Kami hubungi', 'Tim menghubungi lewat WhatsApp.'], ['Bahas kebutuhan', 'Kami tanya detail yang diperlukan.'], ['Terima penawaran', 'Kamu dapat harga dan jadwal tertulis.']], gaya: { latar: 'lembut' } }), B.testimoni({ gaya: { latar: 'latar' } }), B.faq({ gaya: { latar: 'lembut' } }), B.kaki(o)
		], temaBernama('Laut'))
	},
	{
		kunci: 'katalog', nama: 'Katalog Toko', untuk: 'Toko', jelas: 'Etalase produk yang tersambung ke stok dan toko online.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Produk', 'produk'], ['Galeri', 'galeri'], ['Lokasi', 'lokasi']] }),
			B.pembuka({ label: 'Koleksi terbaru', judul: 'Pakaian harian yang nyaman dipakai', teks: 'Ganti dengan ciri khas tokomu.', tombol: 'Lihat koleksi', aksi: ke('produk'), gambar: '/lp-contoh/pakaian.svg' }),
			B.produk({ judul: 'Koleksi kami', kolom: 4, jumlah: 8, gaya: { latar: 'latar', lebar: 'lebar' } }), B.fotoTeks({ gambar: '/lp-contoh/pakaian.svg', judul: 'Dibuat dengan bahan pilihan', gaya: { latar: 'lembut' }, balik: true }), B.galeri({ gambar: ['pakaian', 'produk', 'pakaian'] }), B.lokasi({ gaya: { latar: 'lembut' } }), B.kaki(o)
		], temaBernama('Hutan')), wa: siram })
	},
	{
		kunci: 'kuliner', nama: 'Kuliner', untuk: 'Toko', jelas: 'Menu, jam buka, dan lokasi untuk warung, kafe, atau katering.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Menu', 'produk'], ['Lokasi', 'lokasi']], tombol: 'Pesan', aksi: wa('Halo, saya mau pesan') }),
			B.pembuka({ label: 'Buka setiap hari', judul: 'Hangat, gurih, dimasak saat dipesan', teks: 'Ceritakan menu andalanmu dan apa yang membuat orang kembali.', tombol: 'Pesan sekarang', aksi: wa('Halo, saya mau pesan'), gambar: '/lp-contoh/makanan.svg', gaya: { latar: 'latar' } }),
			B.produk({ judul: 'Menu andalan', gaya: { latar: 'lembut' } }), B.fotoTeks({ gambar: '/lp-contoh/kopi.svg', judul: 'Tempat untuk duduk santai', poin: ['Tulis fasilitas tempatmu', 'Tulis jumlah kursi atau area', 'Tulis layanan pesan antar'], balik: true }), B.testimoni(), B.lokasi(), B.kaki(o)
		], temaBernama('Bata')), wa: siram })
	},
	{
		kunci: 'jasa', nama: 'Jasa Profesional', untuk: 'Jasa', jelas: 'Layanan, cara kerja, dan formulir konsultasi.',
		buat: (o) => ({ ...halaman([
			B.navigasi({ ...o, menu: [['Layanan', 'keunggulan'], ['Harga', 'harga'], ['Kontak', 'form']] }),
			B.pembuka({ label: 'Untuk usaha kecil dan menengah', judul: 'Pekerjaan rapi, jadwal jelas', teks: 'Jelaskan layananmu dan hasil yang diterima klien.', tombol: 'Jadwalkan konsultasi', aksi: ke('form'), gambar: '/lp-contoh/kerja.svg' }),
			B.keunggulan({ judul: 'Layanan kami', butir: [['alat', 'Layanan pertama', 'Apa yang dikerjakan dan hasilnya.'], ['grafik', 'Layanan kedua', 'Apa yang dikerjakan dan hasilnya.'], ['orang', 'Layanan ketiga', 'Apa yang dikerjakan dan hasilnya.']] }),
			B.langkah({ judul: 'Cara kami bekerja', butir: [['Diskusi', 'Kami dengar kebutuhanmu.'], ['Pengerjaan', 'Kamu dapat kabar di tiap tahap.'], ['Serah terima', 'Hasil diperiksa bersama.']], gaya: { latar: 'lembut' } }), B.harga(), B.faq({ gaya: { latar: 'lembut' } }), B.formulir({ judul: 'Ceritakan kebutuhanmu', gaya: { latar: 'latar' } }), B.kaki(o)
		], temaBernama('Laut')), wa: siram })
	},
	{
		kunci: 'acara', nama: 'Webinar dan Acara', untuk: 'Acara', jelas: 'Pendaftaran acara dengan jadwal, materi, dan hitung mundur.',
		buat: (o) => halaman([
			B.pembuka({ label: 'Online · tulis tanggal dan jam', judul: 'Kelas foto produk memakai HP', teks: 'Ganti dengan judul acaramu dan siapa yang cocok ikut.', tombol: 'Daftar sekarang', aksi: ke('form'), gambar: '/lp-contoh/kelas.svg', gaya: { latar: 'latar' } }), B.promo({ judul: 'Acara dimulai dalam' }),
			B.keunggulan({ judul: 'Yang akan dipelajari', butir: [['kamera', 'Materi pertama', 'Hasil belajar yang bisa langsung dipakai.'], ['sorot', 'Materi kedua', 'Hasil belajar yang bisa langsung dipakai.'], ['grafik', 'Materi ketiga', 'Hasil belajar yang bisa langsung dipakai.']] }),
			B.fotoTeks({ gambar: '/lp-contoh/kerja.svg', judul: 'Kenalan dengan pembicara', teks: 'Tulis nama, pekerjaan, dan pengalaman yang relevan.', gaya: { latar: 'lembut' } }), B.faq({ butir: [['Apakah ada rekaman?', 'Tulis jawabannya.'], ['Apakah dapat sertifikat?', 'Tulis jawabannya.']] }),
			B.formulir({ judul: 'Amankan tempatmu', teks: 'Tautan acara dikirim lewat WhatsApp.', form: { kolom: [isian('Nama lengkap', 'nama', true), isian('Email', 'email', true), isian('Nomor WhatsApp', 'telepon', true)], tombol: 'Daftar', sukses: 'Pendaftaran diterima. Kami kirim detail acara lewat WhatsApp.' }, gaya: { latar: 'utama', teks: 'latar' } }), B.kaki(o)
		], temaBernama('Malam'))
	},
	{
		kunci: 'properti', nama: 'Properti', untuk: 'Jasa', jelas: 'Tampilkan unit, spesifikasi, lokasi, dan jadwal survei.',
		buat: (o) => ({ ...halaman([
			B.pembukaTengah({ judul: 'Rumah dua lantai dekat pusat kota', teks: 'Ganti dengan nama proyek, lokasi, dan harga mulai.', tombol: 'Jadwalkan survei', aksi: ke('form'), gaya: { gambar: '/lp-contoh/rumah.svg', gelap: 52, latar: '#2a2622', teks: '#ffffff', padAtas: 190, padBawah: 190 } }),
			bagian([['3', 'Kamar tidur'], ['2', 'Kamar mandi'], ['90 m²', 'Luas bangunan'], ['105 m²', 'Luas tanah']].map(([angka, label]) => kolom([el('statistik', { angka, label }, { rata: 'center' })], 3)), { padAtas: 52, padBawah: 52, duaHp: true, latar: 'lembut' }),
			B.fotoTeks({ gambar: '/lp-contoh/rumah.svg', judul: 'Tata ruang yang lega' }), B.galeri({ gambar: ['rumah', 'kerja', 'rumah'] }), B.lokasi({ judul: 'Lokasi', gaya: { latar: 'lembut' } }), B.formulir({ judul: 'Jadwalkan survei', form: { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true), isian('Tanggal survei', 'tanggal')], tombol: 'Kirim jadwal' }, gaya: { latar: 'latar' } }), B.kaki(o)
		], temaBernama('Hitam')), wa: siram })
	},
	{
		kunci: 'bio', nama: 'Tautan Bio', untuk: 'Media sosial', jelas: 'Kumpulan tautan untuk bio Instagram dan TikTok.',
		buat: (o) => halaman([bagian([kolom([
			el('gambar', { src: '/lp-contoh/produk.svg', rasio: '1/1', alt: '' }, { lebar: 112, sudut: 999, rata: 'center' }), el('judul', { html: o?.nama || 'Nama Usaha', tag: 'h1' }, { ukuran: 28, ...{ rata: 'center' } }), el('teks', { html: 'Satu kalimat tentang usahamu' }, { rata: 'center' }),
			el('tombol', { teks: 'Belanja di toko online', aksi: { jenis: 'toko', nilai: '', pesan: '' }, penuh: true, ikon: 'tas' }), el('tombol', { teks: 'Chat WhatsApp', aksi: wa('Halo, saya mau tanya'), penuh: true, varian: 'garis', ikon: 'whatsapp' }), el('tombol', { teks: 'Tautan lain', aksi: { jenis: 'url', nilai: '', pesan: '' }, penuh: true, varian: 'garis' }), el('sosial', {}, { rata: 'center', marAtas: 12 })
		])], { lebar: 'kecil', padAtas: 72, padBawah: 72, latar: 'lembut', tinggi: 760 })], temaBernama('Mawar'))
	},
	{
		kunci: 'segera', nama: 'Segera Hadir', untuk: 'Peluncuran', jelas: 'Kumpulkan daftar tunggu sebelum produk dirilis.',
		buat: (o) => halaman([bagian([kolom([
			el('lencana', { teks: 'Segera hadir' }, { rata: 'center' }), el('judul', { html: 'Sesuatu yang baru sedang kami siapkan', tag: 'h1' }, { ukuran: 54, rata: 'center' }), el('teks', { html: 'Tinggalkan kontak untuk jadi yang pertama tahu.' }, { ukuran: 18, rata: 'center' }), el('hitung', {}, { rata: 'center' }),
			el('formulir', { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true)], tombol: 'Kabari saya', sukses: 'Sip, kami kabari saat rilis.' }, { lebar: 420, rata: 'center', marAtas: 12 })
		])], { lebar: 'sempit', padAtas: 110, padBawah: 110, tinggi: 720 }, { jangkar: 'form' }), B.kaki(o)], temaBernama('Malam'))
	},
	{ kunci: 'kosong', nama: 'Halaman Kosong', untuk: 'Bebas', jelas: 'Mulai dari nol, susun sendiri.', buat: () => halaman([]) }
];

/** Nama template lama di database dan aplikasi HP → template baru */
/** @type {Record<string, string>} */
const PADANAN = { promo: 'promo', leadgen: 'kontak', 'lead-gen': 'kontak', catalog: 'katalog', portfolio: 'jasa', minimal: 'jasa', luxury: 'iklan-produk', event: 'acara', seasonal: 'promo', webinar: 'acara', restaurant: 'kuliner', 'promo-ramadhan': 'promo', 'product-launch': 'iklan-produk' };

/** @param {string | null | undefined} kunci */
export const cariTemplate = (kunci) => TEMPLATE.find((t) => t.kunci === kunci) || TEMPLATE.find((t) => t.kunci === PADANAN[String(kunci)]) || null;

/** @param {string} kunci @param {string} [nama] nama usaha */
export function dokumenTemplate(kunci, nama = '') {
	const t = cariTemplate(kunci) || TEMPLATE[2];
	return t.buat(nama ? { nama: lolosHtml(nama) } : {});
}
