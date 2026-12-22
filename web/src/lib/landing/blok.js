/**
 * Blok siap pakai: satu section utuh yang tinggal diganti isinya. Dipakai panel "Blok" di editor dan menyusun template.
 * Teks sengaja berupa petunjuk isi. Jangan menulis ulasan, angka, atau klaim karangan di sini: isinya bisa ikut terbit.
 */
import { bagian, elemen as el, kolom } from './model.js';

/** @typedef {Record<string, any>} O */
const tengah = { rata: 'center' };
const kartu = { latar: 'latar', padX: 24, padY: 24, sudut: 14, garis: 1 };
const kepala = (/** @type {string} */ judul, /** @type {string} */ sub = '') => kolom([el('judul', { html: judul }, tengah), ...(sub ? [el('teks', { html: sub }, tengah)] : [])]);
const wa = (/** @type {string} */ pesan = '') => ({ jenis: 'wa', nilai: '', pesan });
const ke = (/** @type {string} */ nilai) => ({ jenis: 'jangkar', nilai, pesan: '' });
const poin = (/** @type {string[]} */ d) => ({ butir: d.map((teks) => ({ teks })) });

const isi = {
	navigasi: (/** @type {O} */ o = {}) => bagian([
		kolom([el('judul', { html: o.nama || 'Nama Usaha', tag: 'p' }, { ukuran: 21 })], 4),
		kolom([el('menu', { butir: (o.menu || [['Keunggulan', 'keunggulan'], ['Tanya jawab', 'faq']]).map((/** @type {string[]} */ m) => ({ teks: m[0], tautan: `#${m[1]}` })) }), el('tombol', { teks: o.tombol || 'Hubungi kami', aksi: o.aksi || wa(), ukuran: 's' })], 8, { baris: true, rata: 'right' })
	], { padAtas: 14, padBawah: 14, tegak: 'center', lengket: true, latar: 'latar', jarak: 16, ...o.gaya }),

	pembuka: (/** @type {O} */ o = {}) => bagian([
		kolom([
			...(o.label === '' ? [] : [el('lencana', { teks: o.label || 'Label singkat' })]),
			el('judul', { html: o.judul || 'Satu kalimat manfaat terbesar untuk pelangganmu', tag: 'h1' }, { ukuran: 52 }),
			el('teks', { html: o.teks || 'Jelaskan untuk siapa produk ini dan masalah apa yang diselesaikan, cukup dua kalimat.' }, { ukuran: 18 }),
			el('tombol', { teks: o.tombol || 'Pesan sekarang', ukuran: 'l', aksi: o.aksi || wa(), ikon: o.ikon || '' }),
			...(o.poin ? [el('daftar', poin(o.poin), { ukuran: 15 })] : [])
		], 6, { }),
		kolom([el('gambar', { src: o.gambar || '/lp-contoh/produk.svg', rasio: o.rasio || '4/3', alt: '' }, { sudut: o.sudut ?? 18 })], 6)
	], { padAtas: 88, padBawah: 96, tegak: 'center', jarak: 56, latar: 'lembut', ...o.gaya }),

	pembukaTengah: (/** @type {O} */ o = {}) => bagian([kolom([
		...(o.label ? [el('lencana', { teks: o.label }, { ...tengah, ...(o.labelGaya || {}) })] : []),
		el('judul', { html: o.judul || 'Judul besar yang langsung menjelaskan penawaranmu', tag: 'h1' }, { ukuran: 58, ...tengah }),
		el('teks', { html: o.teks || 'Tambahkan satu kalimat pendukung.' }, { ukuran: 19, ...tengah }),
		...(o.sebelumTombol || []),
		el('tombol', { teks: o.tombol || 'Lihat penawaran', ukuran: 'l', aksi: o.aksi || ke('form'), varian: o.varian || 'aksen' }, tengah)
	])], { lebar: 'sempit', padAtas: 120, padBawah: 120, latar: 'utama', teks: '#ffffff', ...o.gaya }),

	keunggulan: (/** @type {O} */ o = {}) => bagian([
		kepala(o.judul || 'Kenapa memilih kami', o.sub),
		...(o.butir || [['perisai', 'Kualitas terjaga', 'Jelaskan bukti kualitasnya, misalnya bahan atau proses.'], ['truk', 'Pengiriman jelas', 'Tulis jangkauan dan lama pengiriman yang sebenarnya.'], ['pesan', 'Mudah dihubungi', 'Tulis jam layanan dan cara menghubungi.']]).map((/** @type {string[]} */ [ikon, judul, teks]) => kolom([el('kotak', { ikon, judul, teks })], 4, o.kartu === false ? {} : kartu))
	], { latar: 'latar', ...o.gaya }, { jangkar: 'keunggulan' }),

	fotoTeks: (/** @type {O} */ o = {}) => {
		const foto = kolom([el('gambar', { src: o.gambar || '/lp-contoh/kerja.svg', rasio: '4/3' })], 6);
		const teks = kolom([el('judul', { html: o.judul || 'Ceritakan satu hal penting' }), el('teks', { html: o.teks || 'Pakai paragraf pendek. Satu blok ini cukup membahas satu manfaat saja.' }), el('daftar', poin(o.poin || ['Fakta pendukung pertama', 'Fakta pendukung kedua', 'Fakta pendukung ketiga'])), ...(o.tombol ? [el('tombol', { teks: o.tombol, aksi: o.aksi || wa() })] : [])], 6);
		return bagian(o.balik ? [teks, foto] : [foto, teks], { tegak: 'center', jarak: 56, balikHp: !!o.balik, ...o.gaya });
	},

	produk: (/** @type {O} */ o = {}) => bagian([kepala(o.judul || 'Produk kami', o.sub || ''), kolom([el('produk', { kolom: o.kolom || 3, jumlah: o.jumlah || 6 })])], { latar: 'lembut', ...o.gaya }, { jangkar: 'produk' }),

	harga: (/** @type {O} */ o = {}) => bagian([
		kepala(o.judul || 'Pilih paket', o.sub || 'Tulis apa saja yang sudah termasuk dalam harga.'),
		...(o.paket || [['Hemat', 'Rp 99.000', ['Isi paket 1', 'Isi paket 2']], ['Lengkap', 'Rp 199.000', ['Semua isi Hemat', 'Isi tambahan 1', 'Isi tambahan 2']], ['Bisnis', 'Rp 399.000', ['Semua isi Lengkap', 'Isi tambahan 3']]]).map((/** @type {any} */ [nama, harga, butir], /** @type {number} */ i) =>
			kolom([el('harga', { nama, harga, ...poin(butir), unggulan: i === 1, label: i === 1 ? 'Rekomendasi' : '', aksi: wa(`Halo, saya mau paket ${nama}`) })], 4))
	], { tegak: 'stretch', ...o.gaya }, { jangkar: 'harga' }),

	testimoni: (/** @type {O} */ o = {}) => bagian([kepala(o.judul || 'Kata pelanggan'), ...[1, 2, 3].map(() => kolom([el('testimoni')], 4, kartu))], { latar: 'lembut', ...o.gaya }),

	angka: (/** @type {O} */ o = {}) => bagian([1, 2, 3, 4].map((n) => kolom([el('statistik', { angka: '00', label: `Isi dengan angka asli usahamu (${n})` }, tengah)], 3)), { padAtas: 56, padBawah: 56, duaHp: true, ...o.gaya }),

	galeri: (/** @type {O} */ o = {}) => bagian([kepala(o.judul || 'Galeri'), kolom([el('galeri', { kolom: 3, rasio: '1/1', gambar: (o.gambar || ['produk', 'pakaian', 'kopi']).map((/** @type {string} */ g) => ({ src: `/lp-contoh/${g}.svg`, alt: '' })) })])], { ...o.gaya }, { jangkar: 'galeri' }),

	video: (/** @type {O} */ o = {}) => bagian([kepala(o.judul || 'Lihat cara kerjanya', o.sub || ''), kolom([el('video')])], { lebar: 'sempit', ...o.gaya }),

	langkah: (/** @type {O} */ o = {}) => bagian([kepala(o.judul || 'Cara pesan'), ...(o.butir || [['Pilih produk', 'Lihat pilihan dan harganya di halaman ini.'], ['Kirim pesanan', 'Isi formulir atau chat lewat WhatsApp.'], ['Terima barang', 'Pesanan diproses setelah pembayaran diterima.']]).map((/** @type {string[]} */ [j, t], /** @type {number} */ i) =>
		kolom([el('judul', { html: String(i + 1), tag: 'p' }, { ukuran: 44, warna: 'utama' }), el('judul', { html: j, tag: 'h3' }, { ukuran: 21 }), el('teks', { html: t }, { ukuran: 16 })], 4))], { ...o.gaya }),

	faq: (/** @type {O} */ o = {}) => bagian([kolom([el('judul', { html: o.judul || 'Yang sering ditanyakan' })], 4), kolom([el('faq', { butir: (o.butir || [['Berapa lama pengirimannya?', 'Tulis perkiraan waktu yang sebenarnya.'], ['Metode bayar apa saja?', 'Sebutkan metode pembayaran yang kamu terima.'], ['Bagaimana kalau barang rusak?', 'Jelaskan aturan garansi atau penukaranmu.']]).map((/** @type {string[]} */ [tanya, jawab]) => ({ tanya, jawab })) })], 8)], { ...o.gaya }, { jangkar: 'faq' }),

	formulir: (/** @type {O} */ o = {}) => bagian([
		kolom([el('judul', { html: o.judul || 'Tertarik? Tinggalkan kontakmu' }), el('teks', { html: o.teks || 'Isi formulir ini, tim kami akan menghubungimu lewat WhatsApp.' }), ...(o.poin ? [el('daftar', poin(o.poin))] : [])], 5),
		kolom([el('formulir', o.form || {})], 7, { latar: 'latar', warna: 'teks', padX: 28, padY: 28, sudut: 18, bayang: 2 })
	], { latar: 'lembut', tegak: 'center', jarak: 56, ...o.gaya }, { jangkar: 'form' }),

	ajakan: (/** @type {O} */ o = {}) => bagian([kolom([el('judul', { html: o.judul || 'Siap pesan?' }, { ukuran: 42, ...tengah }), el('teks', { html: o.teks || 'Tulis satu alasan untuk menghubungi sekarang.' }, { ukuran: 18, ...tengah }), el('tombol', { teks: o.tombol || 'Chat WhatsApp', ukuran: 'l', ikon: 'whatsapp', varian: 'aksen', aksi: o.aksi || wa() }, tengah)])], { lebar: 'sempit', latar: 'utama', teks: '#ffffff', padAtas: 96, padBawah: 96, ...o.gaya }),

	promo: (/** @type {O} */ o = {}) => bagian([kolom([el('judul', { html: o.judul || 'Promo berakhir dalam' }, { ukuran: 26, ...tengah }), el('hitung', { sampai: '' }, tengah)])], { lebar: 'sempit', padAtas: 44, padBawah: 44, latar: 'lembut', ...o.gaya }),

	lokasi: (/** @type {O} */ o = {}) => bagian([kolom([el('judul', { html: o.judul || 'Kunjungi kami' }), el('daftar', { ikon: 'jam', ...poin(['Tulis hari dan jam buka']) }), el('daftar', { ikon: 'lokasi', ...poin(['Tulis alamat lengkap']) }), el('tombol', { teks: 'Tanya lewat WhatsApp', aksi: wa(), varian: 'garis' })], 5), kolom([el('peta')], 7)], { tegak: 'center', ...o.gaya }, { jangkar: 'lokasi' }),

	kaki: (/** @type {O} */ o = {}) => bagian([kolom([el('judul', { html: o.nama || 'Nama Usaha', tag: 'p' }, { ukuran: 20 }), el('teks', { html: 'Alamat usaha · Jam buka' }, { ukuran: 15 })], 7), kolom([el('sosial', {}, { rata: 'right', rataHp: 'left' })], 5)], { latar: 'teks', teks: 'latar', padAtas: 44, padBawah: 44, tegak: 'center', ...o.gaya })
};
export const B = isi;

/** @type {{ kunci: keyof typeof isi, nama: string, grup: string }[]} */
export const BLOK = [
	{ kunci: 'pembuka', nama: 'Pembuka dengan foto', grup: 'Pembuka' }, { kunci: 'pembukaTengah', nama: 'Pembuka tengah', grup: 'Pembuka' }, { kunci: 'navigasi', nama: 'Menu atas', grup: 'Pembuka' },
	{ kunci: 'keunggulan', nama: 'Keunggulan', grup: 'Isi' }, { kunci: 'fotoTeks', nama: 'Foto dan teks', grup: 'Isi' }, { kunci: 'langkah', nama: 'Langkah', grup: 'Isi' }, { kunci: 'galeri', nama: 'Galeri', grup: 'Isi' }, { kunci: 'video', nama: 'Video', grup: 'Isi' }, { kunci: 'angka', nama: 'Angka penting', grup: 'Isi' }, { kunci: 'testimoni', nama: 'Testimoni', grup: 'Isi' }, { kunci: 'faq', nama: 'Tanya jawab', grup: 'Isi' },
	{ kunci: 'produk', nama: 'Produk toko', grup: 'Jualan' }, { kunci: 'harga', nama: 'Paket harga', grup: 'Jualan' }, { kunci: 'promo', nama: 'Hitung mundur', grup: 'Jualan' }, { kunci: 'formulir', nama: 'Formulir', grup: 'Jualan' }, { kunci: 'ajakan', nama: 'Ajakan', grup: 'Jualan' },
	{ kunci: 'lokasi', nama: 'Lokasi', grup: 'Penutup' }, { kunci: 'kaki', nama: 'Kaki halaman', grup: 'Penutup' }
];
