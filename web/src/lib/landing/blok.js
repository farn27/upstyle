/**
 * Blok siap pakai: satu section utuh yang tinggal diganti isinya. Dipakai panel "Blok" di editor dan menyusun template.
 * Teksnya contoh yang wajar dan ditandai `c`, jadi pengecekan sebelum terbit mengingatkan yang belum diganti.
 * Jangan menulis ulasan, jumlah pelanggan, atau penghargaan karangan di sini.
 */
import { bagian, elemen as el, kolom } from './model.js';
import { urlFoto as foto } from './foto.js';

/** @typedef {Record<string, any>} O */
const TENGAH = { rata: 'center' };
const KARTU = { latar: 'latar', warna: 'teks', padX: 26, padY: 28, sudut: 16, garis: 1 };
const GELAP = { gelap: 62, gelapWarna: '#0d1110', teks: '#ffffff' };
const wa = (/** @type {string} */ pesan = '') => ({ jenis: 'wa', nilai: '', pesan });
const ke = (/** @type {string} */ nilai) => ({ jenis: 'jangkar', nilai, pesan: '' });
const isian = (/** @type {string} */ label, /** @type {string} */ jenis, wajib = false, /** @type {any} */ lain = {}) => ({ label, jenis, wajib, isian: '', pilihan: '', separuh: false, ...lain });
const poin = (/** @type {string[]} */ d) => ({ butir: d.map((teks) => ({ teks })) });
/** Judul umum seperti "Tanya jawab" sah dibiarkan, jadi tidak dihitung sebagai isi contoh. @param {any} e */
const umum = (e) => { delete e.c; return e; };

const J = (/** @type {string} */ html, ukuran = 38, /** @type {O} */ gaya = {}, tag = 'h2') => el('judul', { html, tag }, { ukuran, ...gaya });
const T = (/** @type {string} */ html, /** @type {O} */ gaya = {}) => el('teks', { html }, gaya);
const G = (/** @type {string} */ src, rasio = '4/3', /** @type {O} */ gaya = {}, /** @type {O} */ data = {}) => el('gambar', { src: /^(\/|https)/.test(src) ? src : foto(src), rasio, ...data }, gaya);
const TB = (/** @type {string} */ teks, /** @type {any} */ aksi, /** @type {O} */ data = {}, /** @type {O} */ gaya = {}) => umum(el('tombol', { teks, aksi, ...data }, gaya));
const L = (/** @type {string} */ teks, /** @type {O} */ gaya = {}, ikon = '') => el('lencana', { teks, ikon }, gaya);
const fotoFoto = (/** @type {string[]} */ d) => d.map((x) => ({ src: foto(x), alt: '' }));
/** Kepala section. rata: tengah (bawaan) atau kiri. @param {O} o @param {string} judul @param {string} [sub] */
const kepala = (o, judul, sub = '') => {
	const r = o.kiri ? {} : TENGAH, s = o.sub ?? sub;
	return kolom([...(o.label ? [L(o.label, r)] : []), o.judul ? J(o.judul, 40, r) : umum(J(judul, 40, r)), ...(s ? [T(s, { ...r, lebar: 620, ...(o.kiri ? {} : TENGAH) })] : [])], 12, { marBawah: 14 });
};
/** Dua tombol berdampingan butuh kolom baris sendiri. */
const lebarBagi = (/** @type {number} */ n) => (n === 2 ? 6 : n === 4 ? 3 : n === 1 ? 12 : 4);

/** Judul dan teks satu kartu, dirapatkan di bawah. @param {string} judul @param {string} teks */
const kolomTeks = (judul, teks) => [J(judul, 27, { marAtas: 70, marAtasHp: 20 }, 'h3'), T(teks, { ukuran: 16 })];

const isi = {
	// ── Kepala halaman ────────────────────────────────────────────────────
	pengumuman: (/** @type {O} */ o = {}) => bagian([kolom([T(o.teks || 'Gratis ongkir untuk pembelian minimal Rp 150.000', { ukuran: 14, tebal: 700, ...TENGAH })])], { padAtas: 11, padBawah: 11, latar: 'utama', teks: 'latar', ...o.gaya }, { nama: 'Pengumuman' }),

	navigasi: (/** @type {O} */ o = {}) => bagian([
		kolom([umum(J(o.nama || 'Nama Usaha', 22, { ukuranHp: 19 }, 'p'))], 4),
		kolom([umum(el('menu', { butir: (o.menu || [['Keunggulan', 'keunggulan'], ['Tanya jawab', 'faq']]).map((/** @type {string[]} */ m) => ({ teks: m[0], tautan: `#${m[1]}` })) })), ...(o.tombol === '' ? [] : [TB(o.tombol || 'Hubungi kami', o.aksi || wa(), { ukuran: 's' })])], 8, { baris: true, rata: 'right' })
	], { padAtas: 14, padBawah: 14, tegak: 'center', lengket: true, latar: 'latar', jarak: 16, duaHp: true, ...o.gaya }, { nama: 'Menu atas' }),

	// ── Pembuka ───────────────────────────────────────────────────────────
	pembuka: (/** @type {O} */ o = {}) => bagian([
		kolom([
			...(o.label || !o.judul ? [L(o.label || 'Baru datang')] : []),
			J(o.judul || 'Kopi segar, disangrai setiap pagi', o.ukuran || 56, o.font ? { font: o.font } : {}, 'h1'),
			T(o.teks || 'Biji pilihan dari petani lokal, digiling saat dipesan, lalu dikirim di hari yang sama.', { ukuran: 18, lebar: 520 }),
			TB(o.tombol || 'Pesan sekarang', o.aksi || wa(), { ukuran: 'l', ikon: o.ikon || '' }),
			...(o.poin ? [el('daftar', poin(o.poin), { ukuran: 15 })] : [])
		], 6),
		kolom([G(o.gambar || 'kopi-bersama', o.rasio || '1/1', { sudut: o.sudut ?? 22, bentuk: o.bentuk || '' })], 6)
	], { padAtas: 80, padBawah: 88, tegak: 'center', jarak: 64, latar: 'lembut', ...o.gaya }, { nama: 'Pembuka' }),

	pembukaTengah: (/** @type {O} */ o = {}) => bagian([kolom([
		...(o.label ? [L(o.label, { ...TENGAH, ...(o.labelGaya || {}) })] : []),
		J(o.judul || 'Diskon akhir pekan untuk semua koleksi', o.ukuran || 64, { ...TENGAH, ...(o.font ? { font: o.font } : {}) }, 'h1'),
		T(o.teks || 'Berlaku untuk pesanan lewat halaman ini sampai hitungan habis.', { ukuran: 19, lebar: 600, ...TENGAH }),
		...(o.sebelumTombol || []),
		TB(o.tombol || 'Lihat penawaran', o.aksi || ke('produk'), { ukuran: 'l', varian: o.varian || 'aksen' }, TENGAH)
	], 12, { jarak: 22 })], { lebar: 'sedang', padAtas: 120, padBawah: 120, latar: 'utama', teks: 'latar', ...o.gaya }, { nama: 'Pembuka' }),

	pembukaFoto: (/** @type {O} */ o = {}) => bagian([kolom([
		...(o.label ? [L(o.label, { latar: '#ffffff', warna: '#15181a' })] : []),
		J(o.judul || 'Makan malam hangat di tengah kota', o.ukuran || 72, {}, 'h1'),
		T(o.teks || 'Dapur terbuka, bahan segar dari pasar pagi, dan meja yang selalu siap untuk keluarga.', { ukuran: 19, lebar: 540 }),
		TB(o.tombol || 'Pesan meja', o.aksi || wa('Halo, saya mau pesan meja'), { ukuran: 'l', varian: o.varian || 'isi', ikon: o.ikon || '' })
	], 8, { jarak: 22 })], { padAtas: 130, padBawah: 90, layar: true, tegak: 'end', gambar: foto(o.gambar || 'restoran'), latar: '#14181a', ...GELAP, gelap: 82, gelapArah: 'kiri', ...o.gaya }, { nama: 'Pembuka' }),

	pembukaBelah: (/** @type {O} */ o = {}) => {
		const teks = kolom([
			...(o.label ? [T(o.label, { ukuran: 15, tebal: 700, warna: o.warnaLabel || 'utama' })] : []),
			J(o.judul || 'Pakaian harian dari linen yang adem', o.ukuran || 60, {}, 'h1'),
			T(o.teks || 'Potongan longgar, warna tenang, dan jahitan yang tahan dipakai bertahun-tahun.', { ukuran: 18, lebar: 460 }),
			TB(o.tombol || 'Lihat koleksi', o.aksi || ke('produk'), { ukuran: 'l', varian: o.varian || 'isi' })
		], 6, { padY: 80, padYHp: 48, tegak: 'center', jarak: 22, ...(o.balik ? { padX: 72, padXHp: 20 } : {}) });
		const f = kolom([], 6, { gambar: foto(o.gambar || 'gaun'), tinggi: o.tinggi || 640, tinggiHp: 340 });
		return bagian(o.balik ? [f, teks] : [teks, f], { lebar: 'tepi', padAtas: 0, padBawah: 0, padAtasHp: 0, padBawahHp: 0, jarak: 0, tegak: 'stretch', latar: 'lembut', ...o.gaya }, { nama: 'Pembuka' });
	},

	pembukaMinimal: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Ruang kerja yang membuat betah', o.ukuran || 84, { huruf: -2.5, spasi: 1.02 }, 'h1')], 8),
		kolom([T(o.teks || 'Kami merancang dan membangun interior kantor kecil, dari gambar awal sampai kursi terakhir.', { ukuran: 18 }), TB(o.tombol || 'Mulai diskusi', o.aksi || ke('form'), { varian: o.varian || 'isi' })], 4, { tegak: 'end' }),
		kolom([G(o.gambar || 'kantor', '21/9', { sudut: o.sudut ?? 0 })], 12, { marAtas: 28 })
	], { padAtas: 96, padBawah: 0, tegak: 'end', jarak: 32, ...o.gaya }, { nama: 'Pembuka' }),

	pembukaKolase: (/** @type {O} */ o = {}) => bagian([
		kolom([
			J(o.judul || 'Rawat kulitmu tanpa ribet', o.ukuran || 58, {}, 'h1'),
			T(o.teks || 'Tiga langkah pagi, tiga langkah malam. Kami bantu pilih yang cocok untuk jenis kulitmu.', { ukuran: 18, lebar: 460 }),
			TB(o.tombol || 'Konsultasi gratis', o.aksi || wa('Halo, saya mau konsultasi'), { ukuran: 'l', ikon: o.aksi && o.aksi.jenis !== 'wa' ? '' : 'whatsapp' })
		], 5, { jarak: 22 }),
		kolom([G((o.gambar || [])[0] || 'perawatan-wajah', '3/4', { sudut: 200 })], 4),
		kolom([G((o.gambar || [])[1] || 'produk-botol', '1/1', { sudut: 200 }), G((o.gambar || [])[2] || 'rias', '1/1', { sudut: 24 })], 3, { jarak: 24 })
	].map((k, i) => (i ? { ...k, lebarHp: 6 } : k)), { padAtas: 72, padBawah: 88, tegak: 'center', jarak: 28, latar: 'lembut', ...o.gaya }, { nama: 'Pembuka' }),

	pembukaForm: (/** @type {O} */ o = {}) => bagian([
		kolom([
			J(o.judul || 'Kirim cucian, terima bersih besok sore', o.ukuran || 58, {}, 'h1'),
			T(o.teks || 'Isi formulir, kurir kami jemput di jam yang kamu pilih.', { ukuran: 19, lebar: 480 }),
			el('daftar', poin(o.poin || ['Jemput dan antar tanpa biaya tambahan', 'Harga dihitung per kilo, ditimbang di depanmu', 'Bayar setelah selesai']), { ukuran: 17 })
		], 7, { jarak: 24 }),
		kolom([J(o.judulForm || 'Jadwalkan penjemputan', 25, {}, 'p'), el('formulir', o.form || { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true, { isian: '08…' }), isian('Tanggal jemput', 'tanggal', true)], tombol: 'Kirim jadwal', catatan: 'Data hanya dipakai untuk menghubungi kamu.' })], 5, { latar: 'latar', warna: 'teks', padX: 32, padY: 34, padXHp: 22, sudut: 20, bayang: 3 })
	], { padAtas: 100, padBawah: 100, tegak: 'center', jarak: 72, gambar: foto(o.gambar || 'bersih-jendela'), latar: '#14181a', ...GELAP, gelap: 74, gelapWarna: 'utama', ...o.gaya }, { nama: 'Pembuka', jangkar: 'form' }),

	pembukaProduk: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Suara jernih seharian', o.ukuran || 76, { huruf: -2, spasi: 1.02 }, 'h1'), T(o.teks || 'Baterai awet, bantalan empuk, dan mikrofon yang tetap jelas di jalan.', { ukuran: 18, lebar: 420 }), el('statistik', { angka: o.harga || 'Rp 349.000', label: o.ketHarga || 'Sudah termasuk pajak', naik: false }, { ukuran: 15 }), TB(o.tombol || 'Beli sekarang', o.aksi || wa('Halo, saya mau pesan'), { ukuran: 'l', varian: o.varian || 'aksen' })], 5, { jarak: 24, tegak: 'center' }),
		kolom([], 7, { gambar: foto(o.gambar || 'headphone'), tinggi: 620, tinggiHp: 320, sudut: o.sudut ?? 28 })
	], { padAtas: 28, padBawah: 28, tegak: 'stretch', jarak: 48, ...o.gaya }, { nama: 'Pembuka' }),

	pembukaVideo: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Lihat cara kerjanya dalam dua menit', o.ukuran || 54, TENGAH, 'h1'), T(o.teks || 'Putar video singkat ini, lalu pilih paket yang cocok.', { ukuran: 18, lebar: 560, ...TENGAH })]),
		kolom([umum(el('video', { sampul: foto(o.gambar || 'rapat') }, { bayang: 3 })), TB(o.tombol || 'Coba sekarang', o.aksi || ke('harga'), { ukuran: 'l' }, { ...TENGAH, marAtas: 14 })])
	], { lebar: 'sedang', padAtas: 80, padBawah: 88, latar: 'lembut', ...o.gaya }, { nama: 'Pembuka' }),

	// ── Isi ───────────────────────────────────────────────────────────────
	keunggulan: (/** @type {O} */ o = {}) => bagian([
		kepala(o, 'Kenapa memilih kami'),
		...(o.butir || [['perisai', 'Bahan terjaga', 'Dipilih sendiri tiap pagi dan disimpan sesuai standar dapur.'], ['truk', 'Kirim di hari yang sama', 'Pesanan sebelum jam 14.00 langsung kami antar.'], ['pesan', 'Mudah dihubungi', 'Balasan WhatsApp setiap hari, jam 08.00 sampai 20.00.']]).map((/** @type {string[]} */ [ikon, judul, teks], /** @type {number} */ _, /** @type {any[]} */ d) => kolom([el('kotak', { ikon, judul, teks })], lebarBagi(d.length), o.kartu === false ? {} : KARTU))
	], { latar: 'lembut', tegak: 'stretch', jarak: 24, ...o.gaya }, { nama: 'Keunggulan', jangkar: 'keunggulan' }),

	keunggulanSamping: (/** @type {O} */ o = {}) => {
		const d = (o.butir || [['daun', 'Bahan alami', 'Tanpa pewangi tambahan, aman untuk kulit sensitif.'], ['jam', 'Selesai tepat waktu', 'Jadwal disepakati di awal dan kami kabari di tiap tahap.'], ['dompet', 'Harga jelas', 'Rincian biaya dikirim tertulis sebelum pekerjaan dimulai.'], ['perisai', 'Bergaransi', 'Ada yang kurang pas? Kami perbaiki tanpa biaya.']]).map((/** @type {string[]} */ [ikon, judul, teks]) => el('kotak', { ikon, judul, teks, letak: 'kiri' }));
		const n = Math.ceil(d.length / 2);
		return bagian([kolom([...(o.label ? [L(o.label)] : []), J(o.judul || 'Hal kecil yang kami urus dengan serius', 42), T(o.teks || 'Supaya kamu tinggal menikmati hasilnya.')], 4), kolom(d.slice(0, n), 4, { jarak: 36 }), kolom(d.slice(n), 4, { jarak: 36 })], { jarak: 48, ...o.gaya }, { nama: 'Keunggulan', jangkar: 'keunggulan' });
	},

	keunggulanFoto: (/** @type {O} */ o = {}) => {
		const d = (o.butir || [['daun', 'Bahan utama', 'Ekstrak lidah buaya dan bunga chamomile.'], ['jam', 'Cepat meresap', 'Tidak lengket, bisa langsung pakai riasan.'], ['perisai', 'Teruji', 'Tulis nomor izin edar produkmu di sini.'], ['hati', 'Ramah kulit', 'Bebas alkohol dan pewangi.']]).map((/** @type {string[]} */ [ikon, judul, teks]) => el('kotak', { ikon, judul, teks }));
		return bagian([kepala(o, 'Yang ada di dalamnya'), kolom(d.slice(0, 2), 3, { jarak: 44, tegak: 'center' }), kolom([G(o.gambar || 'produk-botol', '3/4', { sudut: 24 })], 6), kolom(d.slice(2), 3, { jarak: 44, tegak: 'center' })], { jarak: 40, tegak: 'stretch', ...o.gaya }, { nama: 'Keunggulan', jangkar: 'keunggulan' });
	},

	kartuLayanan: (/** @type {O} */ o = {}) => bagian([
		kepala(o, 'Layanan kami'),
		...(o.butir || [['salon', 'Potong dan tata', 'Konsultasi model sebelum mulai, termasuk cuci rambut.'], ['tata-rambut', 'Pewarnaan', 'Pilih warna dari katalog, dicoba dulu di helai kecil.'], ['perawatan-wajah', 'Perawatan wajah', 'Pembersihan lembut selama 60 menit.']]).map((/** @type {string[]} */ [f, judul, teks, tombol], /** @type {number} */ _, /** @type {any[]} */ d) => kolom([el('kartu', { src: foto(f), judul, teks, tombol: tombol ?? 'Tanya jadwal', aksi: o.aksi || wa(`Halo, saya mau tanya soal ${judul}`), letak: o.letak || 'bawah', rasio: o.rasio || '4/3' })], lebarBagi(d.length)))
	], { jarak: 28, tegak: 'stretch', ...o.gaya }, { nama: 'Layanan', jangkar: 'layanan' }),

	bento: (/** @type {O} */ o = {}) => {
		const f = o.foto || ['mi-kuah', 'dimsum', 'sate', 'kafe'];
		const t = o.butir || [['Ramen kuah kaldu', 'Direbus delapan jam'], ['Dimsum kukus', 'Isi ayam dan udang'], ['Sate bakar', 'Tujuh tusuk per porsi'], ['Tempatnya', 'Teras terbuka dan ruang ber-AC']];
		const K = (/** @type {number} */ i, /** @type {number} */ lebar, tinggi = 340) => kolom([J(t[i][0], i ? 24 : 34, {}, 'h3'), T(t[i][1], { ukuran: 16 })], lebar, { gambar: foto(f[i]), gelap: 78, gelapArah: 'bawah', gelapWarna: '#0d1110', warna: '#ffffff', tinggi, tinggiHp: 240, padX: 26, padY: 24, sudut: 20, tegak: 'end', jarak: 4, sorot: 'naik' });
		return bagian([...(o.tanpaJudul ? [] : [kepala({ kiri: true, ...o }, 'Yang paling sering dipesan')]), K(0, 7, 400), K(1, 5, 400), K(2, 5), K(3, 7)], { jarak: 18, tegak: 'stretch', ...o.gaya }, { nama: 'Sorotan' });
	},

	fotoTeks: (/** @type {O} */ o = {}) => {
		const f = kolom([G(o.gambar || 'biji-kopi', o.rasio || '4/3', { sudut: o.sudut ?? 20, bentuk: o.bentuk || '' })], 6);
		const t = kolom([...(o.label ? [L(o.label)] : []), J(o.judul || 'Disangrai dalam jumlah kecil', 42), T(o.teks || 'Kami menyangrai lima kilo sekali jalan supaya rasanya tetap terjaga dari cangkir pertama sampai terakhir.', { ukuran: 17 }), ...(o.poin === false ? [] : [el('daftar', poin(o.poin || ['Tanggal sangrai tertulis di kemasan', 'Tersedia giling halus, sedang, dan kasar', 'Bisa langganan mingguan']))]), ...(o.tombol ? [TB(o.tombol, o.aksi || wa(), { varian: 'garis' })] : [])], 6, { jarak: 20 });
		return bagian(o.balik ? [t, f] : [f, t], { tegak: 'center', jarak: 72, balikHp: !!o.balik, ...o.gaya }, { nama: 'Foto dan teks' });
	},

	fotoTumpuk: (/** @type {O} */ o = {}) => bagian([
		kolom([G((o.gambar || [])[0] || 'ruang-santai', '3/4', { sudut: 18, lebar: 420 }), G((o.gambar || [])[1] || 'ruang-tamu', '1/1', { sudut: 18, lebar: 250, rata: 'right', marAtas: -210, marAtasHp: -110, lebarHp: 170, bayang: 3 })], 6),
		kolom([J(o.judul || 'Dikerjakan tukang yang sama dari awal sampai selesai', 42), T(o.teks || 'Satu tim menangani satu rumah. Kamu tahu siapa yang datang, dan mereka paham detail yang kamu minta.', { ukuran: 17 }), el('kutipan', { teks: o.kutipan || 'Kalau belum rapi, belum kami anggap selesai.', sumber: o.sumber || 'Nama pemilik' }, { ukuran: 22, marAtas: 14 })], 6, { jarak: 20 })
	], { tegak: 'center', jarak: 80, ...o.gaya }, { nama: 'Cerita' }),

	fotoPenuh: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Datang pagi, lihat matahari terbit dari teras', 38), T(o.teks || 'Kamar menghadap timur, sarapan diantar ke meja, dan jalur jalan kaki langsung ke pantai.'), ...(o.tombol === '' ? [] : [TB(o.tombol || 'Cek ketersediaan', o.aksi || wa())])], 5, { latar: 'latar', warna: 'teks', padX: 38, padY: 40, padXHp: 24, padYHp: 28, sudut: 18, jarak: 18 })], { gambar: foto(o.gambar || 'pantai'), latar: '#20282a', padAtas: 150, padBawah: 90, padAtasHp: 220, padBawahHp: 24, tinggi: 620, ...o.gaya }, { nama: 'Foto penuh' }),

	langkah: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Cara pesan'), ...(o.butir || [['Pilih produk', 'Lihat pilihan dan harganya di halaman ini.'], ['Kirim pesanan', 'Isi formulir atau chat lewat WhatsApp.'], ['Terima barang', 'Pesanan diproses setelah pembayaran diterima.']]).map((/** @type {string[]} */ [j, t], /** @type {number} */ i, /** @type {any[]} */ d) =>
		kolom([umum(J(String(i + 1), 54, { warna: 'utama' }, 'p')), umum(J(j, 23, {}, 'h3')), umum(T(t, { ukuran: 16 }))], lebarBagi(d.length), { jarak: 10 }))], { jarak: 48, ...o.gaya }, { nama: 'Langkah' }),

	langkahFoto: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Dari chat sampai terpasang', 42), el('linimasa', { butir: (o.butir || [['Hari 1', 'Kirim foto ruangan', 'Cukup foto dari HP dan ukuran kasar.'], ['Hari 3', 'Terima gambar dan harga', 'Kamu bisa minta ubah sebelum setuju.'], ['Hari 10', 'Pemasangan', 'Tim datang sesuai jadwal dan merapikan sisa kerja.']]).map((/** @type {string[]} */ [waktu, judul, teks]) => ({ waktu, judul, teks })) })], 6, { jarak: 36 }),
		kolom([G(o.gambar || 'ruang-tamu', '4/5', { sudut: 20 })], 6)
	], { tegak: 'center', jarak: 72, ...o.gaya }, { nama: 'Langkah' }),

	jadwal: (/** @type {O} */ o = {}) => bagian([kolom([o.judul ? J(o.judul, 42) : umum(J('Susunan acara', 42)), T(o.teks || 'Waktu dalam WIB. Datang 15 menit lebih awal untuk daftar ulang.')], 4), kolom([el('linimasa', { butir: (o.butir || [['09.00', 'Daftar ulang', 'Kopi dan kudapan tersedia.'], ['09.30', 'Sesi pertama', 'Dasar pencahayaan memakai jendela rumah.'], ['11.00', 'Praktik', 'Bawa satu produk untuk difoto bersama.'], ['12.30', 'Tanya jawab', 'Bahas hasil foto peserta.']]).map((/** @type {string[]} */ [waktu, judul, teks]) => ({ waktu, judul, teks })) })], 8)], { jarak: 48, latar: 'lembut', ...o.gaya }, { nama: 'Jadwal', jangkar: 'jadwal' }),

	tab: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Pilih yang sesuai kebutuhanmu'), kolom([el('tab', { butir: (o.butir || [['Rumah', 'Bersih menyeluruh untuk kamar, dapur, dan kamar mandi. Dua orang, sekitar tiga jam.', 'ruang-keluarga'], ['Kantor', 'Dikerjakan setelah jam kerja supaya tidak mengganggu. Bisa terjadwal mingguan.', 'lorong-kantor'], ['Pindahan', 'Bersihkan rumah kosong sebelum ditempati, termasuk kaca dan lemari.', 'rumah-kayu']]).map((/** @type {string[]} */ [judul, teks, f]) => ({ judul, teks, gambar: f ? foto(f) : '' })) }, TENGAH)])], { ...o.gaya }, { nama: 'Tab' }),

	banding: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Geser untuk lihat hasilnya', 42), T(o.teks || 'Foto diambil di tempat dan cahaya yang sama. Ganti dengan hasil kerjamu sendiri.')], 5), kolom([el('banding', { sebelum: foto((o.gambar || [])[0] || 'ruang-santai'), sesudah: foto((o.gambar || [])[1] || 'ruang-tamu') })], 7)], { tegak: 'center', jarak: 56, ...o.gaya }, { nama: 'Sebelum dan sesudah' }),

	tabel: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Bandingkan dulu'), kolom([el('tabel', { kepala: o.kepala || 'Yang kamu dapat | Kami | Cara lama', ...poin(o.baris || ['Harga tertulis di awal | ya | tidak', 'Jadwal bisa dipilih | ya | tidak', 'Garansi pengerjaan | 7 hari | tidak', 'Bayar setelah selesai | ya | ya']) })])], { lebar: 'sempit', padAtas: 88, padBawah: 88, latar: 'lembut', ...o.gaya }, { nama: 'Perbandingan', jangkar: 'biaya' }),

	angka: (/** @type {O} */ o = {}) => bagian((o.butir || [['00', 'Isi dengan jumlah pelangganmu'], ['00', 'Isi dengan lama usahamu'], ['00', 'Isi dengan jumlah pesanan'], ['00', 'Isi dengan kota yang dilayani']]).map((/** @type {string[]} */ [angka, label]) => kolom([el('statistik', { angka, label }, TENGAH)], 3)), { padAtas: 56, padBawah: 56, duaHp: true, ...o.gaya }, { nama: 'Angka penting' }),

	kutipan: (/** @type {O} */ o = {}) => bagian([kolom([umum(el('ikon', { ikon: o.ikon || 'hati', bentuk: 'polos', besar: 34 }, { ...TENGAH, warna: 'aksen' })), el('kutipan', { teks: o.teks || 'Kami mulai dari satu kompor di dapur ibu, dan resepnya belum pernah berubah.', sumber: o.sumber || 'Nama pendiri' }, { ukuran: 36, ...TENGAH })], 12, { jarak: 24 })], { lebar: 'sedang', padAtas: 110, padBawah: 110, ...o.gaya }, { nama: 'Kutipan' }),

	galeri: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Galeri'), kolom([el('galeri', { kolom: o.kolom || 3, rasio: o.rasio || '1/1', gambar: fotoFoto(o.gambar || ['kue-cokelat', 'roti', 'kopi', 'kafe', 'kue-ulang-tahun', 'biji-kopi']) })])], { ...o.gaya }, { nama: 'Galeri', jangkar: 'galeri' }),

	galeriMozaik: (/** @type {O} */ o = {}) => bagian([kepala({ kiri: true, ...o }, 'Lihat lebih dekat'), kolom([el('galeri', { kolom: 4, tata: 'mozaik', gambar: fotoFoto(o.gambar || ['rumah', 'ruang-tamu', 'ruang-keluarga', 'ruang-santai', 'rumah-kayu']) })])], { ...o.gaya }, { nama: 'Galeri', jangkar: 'galeri' }),

	galeriGeser: (/** @type {O} */ o = {}) => bagian([kepala({ kiri: true, ...o }, 'Hasil kerja terbaru'), kolom([el('slider', { tampil: o.tampil || 3, rasio: o.rasio || '4/5', gambar: fotoFoto(o.gambar || ['pengantin', 'meja-pesta', 'cincin', 'panggung', 'kue-ulang-tahun']) })])], { ...o.gaya }, { nama: 'Galeri geser', jangkar: 'galeri' }),

	video: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Lihat cara kerjanya'), kolom([umum(el('video', { sampul: foto(o.gambar || 'bekerja') }))])], { lebar: 'sedang', ...o.gaya }, { nama: 'Video' }),

	testimoni: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Kata pelanggan'), ...[1, 2, 3].map(() => kolom([el('testimoni')], 4, KARTU))], { latar: 'lembut', tegak: 'stretch', jarak: 24, ...o.gaya }, { nama: 'Testimoni' }),

	ulasanGeser: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Kata pelanggan'), kolom([el('ulasan', { tampil: 3 })])], { latar: 'lembut', ...o.gaya }, { nama: 'Ulasan' }),

	berjalan: (/** @type {O} */ o = {}) => bagian([kolom([el('berjalan', { ...poin(o.butir || ['Dimasak saat dipesan', 'Buka setiap hari', 'Terima pesanan acara', 'Bisa antar']), pemisah: o.pemisah || 'bintang' }, { ukuran: o.ukuran || 20 })])], { lebar: 'tepi', padAtas: 20, padBawah: 20, latar: 'aksen', teks: 'latar', ...o.gaya }, { nama: 'Teks berjalan' }),

	logo: (/** @type {O} */ o = {}) => bagian([kolom([umum(T(o.judul || 'Bisa dibayar dengan', { ukuran: 15, ...TENGAH })), umum(el('logo', {}, TENGAH))])], { padAtas: 44, padBawah: 44, ...o.gaya }, { nama: 'Logo' }),

	tim: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Orang di baliknya', 'Kenalan dengan tim yang akan membantumu.'), ...(o.butir || [['kasir', 'Nama', 'Pelayanan'], ['mentor', 'Nama', 'Produksi'], ['tata-rambut', 'Nama', 'Pemilik']]).map((/** @type {string[]} */ [f, judul, teks], /** @type {number} */ _, /** @type {any[]} */ d) => kolom([el('kartu', { src: foto(f), judul, teks, tombol: '', aksi: { jenis: 'url', nilai: '', pesan: '' }, rasio: d.length === 2 ? '4/3' : '4/5' })], lebarBagi(d.length)))], { jarak: 28, ...o.gaya }, { nama: 'Tim', jangkar: 'tim' }),

	kemajuan: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Kuota kelas terisi', 40), T(o.teks || 'Perbarui angkanya sesuai jumlah pendaftar yang sebenarnya.')], 5), kolom([el('kemajuan', { butir: (o.butir || [['Kelas pagi', 50], ['Kelas sore', 25]]).map((/** @type {any[]} */ [teks, persen]) => ({ teks, persen })) })], 7)], { tegak: 'center', jarak: 56, ...o.gaya }, { nama: 'Kuota' }),

	faq: (/** @type {O} */ o = {}) => bagian([kolom([o.judul ? J(o.judul, 42) : umum(J('Yang sering ditanyakan', 42)), umum(T('Tidak menemukan jawabannya? Kirim pesan, kami bantu.')), TB('Tanya lewat WhatsApp', wa('Halo, saya mau tanya'), { varian: 'garis', ikon: 'whatsapp' })], 4, { jarak: 18 }), kolom([el('faq', { butir: (o.butir || [['Berapa lama pengirimannya?', 'Dalam kota sampai di hari yang sama. Luar kota dua sampai empat hari kerja.'], ['Metode bayar apa saja?', 'Transfer bank, QRIS, dan bayar di tempat untuk dalam kota.'], ['Bagaimana kalau barang rusak?', 'Kirim foto maksimal 24 jam setelah diterima, kami ganti dengan yang baru.'], ['Apakah bisa pesan banyak?', 'Bisa. Hubungi kami tiga hari sebelumnya untuk harga khusus.']]).map((/** @type {string[]} */ [tanya, jawab]) => ({ tanya, jawab })) }, { ukuran: 17 })], 8)], { jarak: 56, ...o.gaya }, { nama: 'Tanya jawab', jangkar: 'faq' }),

	// ── Jualan ────────────────────────────────────────────────────────────
	produk: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Produk kami'), kolom([umum(el('produk', { kolom: o.kolom || 3, jumlah: o.jumlah || 6 }))])], { ...o.gaya }, { nama: 'Produk', jangkar: 'produk' }),
	produkGeser: (/** @type {O} */ o = {}) => bagian([kepala({ kiri: true, ...o }, 'Baru masuk'), kolom([umum(el('produk', { tata: 'geser', jumlah: 10 }))])], { latar: 'lembut', ...o.gaya }, { nama: 'Produk geser', jangkar: 'produk' }),
	produkDaftar: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Pilihan minggu ini'), kolom([umum(el('produk', { tata: 'daftar', jumlah: 4 }))])], { ...o.gaya }, { nama: 'Daftar produk', jangkar: 'produk' }),

	harga: (/** @type {O} */ o = {}) => bagian([
		kepala(o, 'Pilih paket', 'Harga sudah termasuk semua yang tertulis. Tidak ada biaya tambahan.'),
		...(o.paket || [['Hemat', 'Rp 99.000', ['Satu kamar', 'Satu petugas', 'Selesai dalam 2 jam']], ['Lengkap', 'Rp 249.000', ['Seluruh rumah sampai 70 m²', 'Dua petugas', 'Alat dan cairan pembersih', 'Garansi 24 jam']], ['Rutin', 'Rp 890.000', ['Empat kali sebulan', 'Petugas tetap', 'Bisa pindah jadwal'], '/bulan']]).map((/** @type {any} */ [nama, harga, butir, satuan], /** @type {number} */ i, /** @type {any[]} */ d) =>
			kolom([el('harga', { nama, harga, satuan: satuan || '', ...poin(butir), unggulan: i === 1, label: i === 1 ? (o.tanda ?? 'Paling sering cocok') : '', tombol: `Pilih ${nama}`, aksi: o.aksi || wa(`Halo, saya mau paket ${nama}`) })], lebarBagi(d.length)))
	], { tegak: 'stretch', jarak: 24, ...o.gaya }, { nama: 'Harga', jangkar: 'harga' }),

	daftarHarga: (/** @type {O} */ o = {}) => {
		const d = (/** @type {string[][]} */ x) => el('daftarHarga', { butir: x.map(([nama, harga, ket]) => ({ nama, harga, ket: ket || '' })) }, { ukuran: 17 });
		const [a, b] = o.menu || [['Makanan', ['Nasi goreng kampung', 'Rp 28.000', 'Telur, ayam suwir, acar'], ['Mi kuah pedas', 'Rp 32.000', 'Udang, telur, sawi'], ['Sate ayam', 'Rp 30.000', 'Tujuh tusuk, lontong']], ['Minuman', ['Kopi susu gula aren', 'Rp 22.000', 'Panas atau dingin'], ['Teh tarik', 'Rp 18.000'], ['Jeruk peras', 'Rp 20.000', 'Tanpa gula tambahan']]];
		return bagian([kepala(o, 'Daftar menu'), kolom([umum(J(a[0], 26, { warna: 'utama' }, 'h3')), d(a.slice(1))], 6, { jarak: 24 }), kolom([umum(J(b[0], 26, { warna: 'utama' }, 'h3')), d(b.slice(1))], 6, { jarak: 24 })], { jarak: 72, ...o.gaya }, { nama: 'Daftar harga', jangkar: 'menu' });
	},

	kupon: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Potongan untuk pesanan pertama', 34), T(o.teks || 'Salin kodenya, lalu tempel saat memesan.')], 6), kolom([el('kupon', { kode: o.kode || 'HALO10', teks: o.ket || 'Potongan 10%, minimal belanja Rp 100.000' })], 6)], { tegak: 'center', latar: 'lembut', padAtas: 52, padBawah: 52, ...o.gaya }, { nama: 'Kupon' }),

	promo: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Harga promo berakhir dalam', 28)], 6), kolom([umum(el('hitung', { sampai: '' }, { rata: 'right', rataHp: 'left' }))], 6)], { padAtas: 34, padBawah: 34, tegak: 'center', latar: 'utama', teks: 'latar', ...o.gaya }, { nama: 'Hitung mundur' }),

	garansi: (/** @type {O} */ o = {}) => bagian([kolom([umum(el('ikon', { ikon: 'perisai', bentuk: 'bulat', besar: 92 }, { rata: 'center', warna: 'utama' }))], 3, { tegak: 'center' }), kolom([J(o.judul || 'Tidak cocok? Uang kembali dalam 7 hari', 32), T(o.teks || 'Kirim balik produknya, sisa isi berapa pun tidak masalah. Dana masuk ke rekeningmu maksimal tiga hari kerja.')], 9, { jarak: 10 })], { tegak: 'center', lebar: 'sedang', latar: 'lembut', padAtas: 56, padBawah: 56, ...o.gaya }, { nama: 'Garansi' }),

	formulir: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Ceritakan kebutuhanmu', 44), T(o.teks || 'Isi formulir ini, kami hubungi lewat WhatsApp di jam kerja.', { ukuran: 18 }), ...(o.poin ? [el('daftar', poin(o.poin))] : [])], 5, { jarak: 18 }),
		kolom([umum(el('formulir', o.form || { kolom: [isian('Nama', 'nama', true, { separuh: true }), isian('Nomor WhatsApp', 'telepon', true, { separuh: true, isian: '08…' }), isian('Pesan', 'panjang')], tombol: 'Kirim' }))], 7, { latar: 'latar', warna: 'teks', padX: 34, padY: 36, padXHp: 22, padYHp: 26, sudut: 20, bayang: 2 })
	], { latar: 'lembut', tegak: 'center', jarak: 64, ...o.gaya }, { nama: 'Formulir', jangkar: 'form' }),

	formulirFoto: (/** @type {O} */ o = {}) => bagian([
		kolom([], 6, { gambar: foto(o.gambar || 'klinik'), tinggi: 620, tinggiHp: 240 }),
		kolom([J(o.judul || 'Buat janji temu', 40), T(o.teks || 'Pilih hari yang kamu mau. Kami konfirmasi jamnya lewat WhatsApp.'), umum(el('formulir', o.form || { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true, { isian: '08…' }), isian('Tanggal', 'tanggal', true, { separuh: true }), isian('Waktu', 'pilihan', true, { separuh: true, pilihan: 'Pagi\nSiang\nSore' })], tombol: 'Kirim janji' }))], 6, { padX: 72, padY: 72, padXHp: 24, padYHp: 44, tegak: 'center', jarak: 18 })
	], { lebar: 'tepi', padAtas: 0, padBawah: 0, padAtasHp: 0, padBawahHp: 0, jarak: 0, tegak: 'stretch', latar: 'lembut', ...o.gaya }, { nama: 'Formulir', jangkar: 'form' }),

	daftarTunggu: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Kabari saya kalau ada yang baru', 34, TENGAH), umum(el('formulir', { kolom: [isian('Nama', 'nama', true, { separuh: true }), isian('Nomor WhatsApp', 'telepon', true, { separuh: true, isian: '08…' })], tombol: o.tombol || 'Daftar' }, { lebar: 560, rata: 'center' }))], 12, { jarak: 24 })], { lebar: 'sempit', latar: 'lembut', ...o.gaya }, { nama: 'Daftar kabar', jangkar: 'form' }),

	ajakan: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Siap pesan hari ini?', 52, TENGAH), T(o.teks || 'Kirim pesan sekarang, kami bantu pilihkan yang pas.', { ukuran: 18, ...TENGAH }), TB(o.tombol || 'Chat WhatsApp', o.aksi || wa(), { ukuran: 'l', ikon: o.ikon ?? 'whatsapp', varian: o.varian || 'aksen' }, { ...TENGAH, marAtas: 8 })])], { lebar: 'sempit', latar: 'utama', teks: 'latar', padAtas: 104, padBawah: 104, ...o.gaya }, { nama: 'Ajakan' }),

	ajakanFoto: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Kursi terbatas, meja favorit cepat penuh', 54), T(o.teks || 'Pesan tempat sekarang dan datang tanpa antre.', { ukuran: 18 }), TB(o.tombol || 'Pesan tempat', o.aksi || wa(), { ukuran: 'l' }, { marAtas: 8 })], 7)], { gambar: foto(o.gambar || 'meja-makan'), latar: '#14181a', ...GELAP, gelap: 86, gelapArah: 'kiri', padAtas: 130, padBawah: 130, ...o.gaya }, { nama: 'Ajakan' }),

	ajakanKartu: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Mulai dari satu pertanyaan', 44), T(o.teks || 'Ceritakan rencanamu, kami bantu hitung kebutuhannya.', { ukuran: 17 }), TB(o.tombol || 'Mulai chat', o.aksi || wa(), { varian: 'aksen', ikon: o.ikon ?? 'whatsapp', ukuran: 'l' }, { marAtas: 6 })], 6, { latar: 'utama', warna: 'latar', padX: 56, padY: 64, padXHp: 26, padYHp: 38, sudut: 24, tegak: 'center' }),
		kolom([], 6, { gambar: foto(o.gambar || 'rapat'), tinggi: 380, tinggiHp: 220, sudut: 24 })
	], { tegak: 'stretch', jarak: 18, ...o.gaya }, { nama: 'Ajakan' }),

	popup: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Sebelum pergi, ambil potongan 10%', 34, TENGAH), T(o.teks || 'Tinggalkan nomormu, kodenya kami kirim lewat WhatsApp.', TENGAH), umum(el('formulir', { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true, { isian: '08…' })], tombol: o.tombol || 'Kirim kode saya' }))], 12, { jarak: 18 })], { lebar: 'kecil', latar: 'latar', padAtas: 48, padBawah: 40, ...o.gaya }, { nama: 'Popup penawaran', jangkar: 'popup', peran: 'popup', popup: { pemicu: 'keluar', tunda: 8 } }),

	bilah: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Paket lengkap Rp 249.000', 18, {}, 'p')], 7), kolom([TB(o.tombol || 'Pesan', o.aksi || wa('Halo, saya mau pesan'), { ukuran: 's' }, { rata: 'right' })], 5)], { padAtas: 12, padBawah: 12, padAtasHp: 10, padBawahHp: 10, tegak: 'center', duaHp: true, latar: 'latar', jarak: 12, ...o.gaya }, { nama: 'Bilah pesan', peran: 'bilah' }),


	// ── Bentuk tambahan ───────────────────────────────────────────────────
	/** Logo di tengah, menu di bawahnya. */
	navigasiTengah: (/** @type {O} */ o = {}) => bagian([kolom([
		umum(J(o.nama || 'Nama Usaha', o.ukuran || 30, { ...TENGAH, ukuranHp: 22 }, 'p')),
		umum(el('menu', { butir: (o.menu || [['Keunggulan', 'keunggulan'], ['Tanya jawab', 'faq']]).map((/** @type {string[]} */ m) => ({ teks: m[0], tautan: `#${m[1]}` })) }, TENGAH))
	], 12, { jarak: 10 })], { padAtas: 26, padBawah: 18, padAtasHp: 16, padBawahHp: 14, latar: 'latar', ...o.gaya }, { nama: 'Menu tengah' }),

	/** Foto dalam bingkai membulat, tulisan di kiri bawah. */
	pembukaBingkai: (/** @type {O} */ o = {}) => bagian([kolom([
		...(o.label ? [L(o.label, { latar: '#ffffff', warna: '#15181a' })] : []),
		J(o.judul || 'Pagi yang tenang dimulai dari sini', o.ukuran || 76, { lebar: 820, spasi: 1.04 }, 'h1'),
		T(o.teks || 'Tulis satu kalimat yang membuat orang ingin membaca lebih jauh.', { ukuran: 19, lebar: 520 }),
		TB(o.tombol || 'Lihat pilihan', o.aksi || ke('layanan'), { ukuran: 'l', varian: o.varian || 'aksen' }, { marAtas: 6 })
	], 12, { gambar: foto(o.gambar || 'ruang-putih'), warna: '#ffffff', gelap: o.gelap ?? 80, gelapArah: 'bawah', gelapWarna: o.gelapWarna || '#0d1110', tinggi: 680, tinggiHp: 560, padX: 60, padY: 56, padXHp: 22, padYHp: 28, sudut: o.sudut ?? 28, tegak: 'end', jarak: 18, latar: '#1b2022' })], { lebar: 'lebar', padAtas: 20, padBawah: 20, padAtasHp: 12, padBawahHp: 12, ...o.gaya }, { nama: 'Pembuka' }),

	/** Judul di tengah, empat foto tinggi berjenjang di bawahnya. */
	pembukaPilar: (/** @type {O} */ o = {}) => bagian([
		kolom([...(o.label ? [L(o.label, TENGAH)] : []), J(o.judul || 'Empat cara menikmati akhir pekan', o.ukuran || 68, { ...TENGAH, lebar: 900 }, 'h1'), T(o.teks || 'Pilih suasana yang kamu cari, sisanya kami siapkan.', { ukuran: 19, lebar: 560, ...TENGAH }), TB(o.tombol || 'Lihat semua', o.aksi || ke('layanan'), { ukuran: 'l' }, { ...TENGAH, marAtas: 6 })], 12, { jarak: 20, marBawah: 32 }),
		...(o.gambar || ['pantai', 'kamar-hijau', 'meja-makan', 'yoga']).map((/** @type {string} */ g, /** @type {number} */ i) => ({ ...kolom([], 3, { gambar: foto(g), tinggi: 420, tinggiHp: i % 3 ? 210 : 260, sudut: o.sudut ?? 20, marAtas: i % 2 ? 56 : 0, marAtasHp: 0 }), lebarHp: 6 }))
	], { padAtas: 88, padBawah: 88, jarak: 20, tegak: 'start', ...o.gaya }, { nama: 'Pembuka' }),

	/** Judul raksasa selebar halaman, foto besar, dan kolom cerita di sampingnya. */
	pembukaMajalah: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Dibuat pelan, dipakai lama', o.ukuran || 124, { huruf: -4, spasi: 0.98, ukuranHp: o.ukuranHp || 52 }, 'h1')], 12, { marBawah: 20 }),
		kolom([G((o.gambar || [])[0] || 'keramik', '4/3', { sudut: o.sudut ?? 0 })], 8),
		kolom([G((o.gambar || [])[1] || 'tembikar', '1/1', { sudut: o.sudut ?? 0 }), T(o.teks || 'Ceritakan siapa yang membuatnya, dari bahan apa, dan kenapa hasilnya berbeda.', { ukuran: 18 }), TB(o.tombol || 'Lihat koleksi', o.aksi || ke('produk'), { varian: o.varian || 'isi' })], 4, { jarak: 22, tegak: 'space-between' })
	], { padAtas: 72, padBawah: 72, jarak: 28, tegak: 'stretch', ...o.gaya }, { nama: 'Pembuka' }),

	/** Foto lebar dengan kartu judul yang menumpang di tepinya. */
	pembukaKartu: (/** @type {O} */ o = {}) => bagian([
		kolom([], 12, { gambar: foto(o.gambar || 'vila'), tinggi: 540, tinggiHp: 300, padX: 0 }),
		kolom([], 1),
		kolom([...(o.label ? [T(o.label, { ukuran: 15, tebal: 700, warna: 'utama' })] : []), J(o.judul || 'Rumah singgah di antara sawah', o.ukuran || 56, {}, 'h1'), T(o.teks || 'Enam kamar, satu kolam, dan sarapan yang dimasak saat kamu bangun.', { ukuran: 18, lebar: 560 }), TB(o.tombol || 'Cek tanggal', o.aksi || ke('form'), { ukuran: 'l' }, { marAtas: 4 })], 8, { latar: 'latar', warna: 'teks', marAtas: -170, marAtasHp: -70, padX: 56, padY: 52, padXHp: 24, padYHp: 30, sudut: o.sudut ?? 0, jarak: 18, lapis: 2 })
	], { lebar: 'tepi', padAtas: 0, padBawah: 64, padAtasHp: 0, jarak: 0, ...o.gaya }, { nama: 'Pembuka' }),

	/** Teks di kiri, kisi empat foto di kanan. */
	pembukaKisi: (/** @type {O} */ o = {}) => bagian([
		kolom([...(o.label ? [L(o.label)] : []), J(o.judul || 'Satu dapur, empat rasa', o.ukuran || 62, {}, 'h1'), T(o.teks || 'Tulis apa yang kamu jual dan untuk siapa, dalam dua baris.', { ukuran: 18, lebar: 440 }), TB(o.tombol || 'Pesan sekarang', o.aksi || wa('Halo, saya mau pesan'), { ukuran: 'l', ikon: o.ikon || '' }, { marAtas: 4 }), ...(o.poin ? [el('daftar', poin(o.poin), { ukuran: 15, marAtas: 6 })] : [])], 5, { jarak: 20, tegak: 'center' }),
		...[[0, 4, 300], [1, 3, 300]].map(([i, l, t]) => ({ ...kolom([], l, { gambar: foto((o.gambar || ['nasi-goreng', 'laksa', 'es-teh', 'kue-keping'])[i]), tinggi: t * 2 - 40, tinggiHp: 200, sudut: o.sudut ?? 22 }), lebarHp: 6 }))
	], { padAtas: 56, padBawah: 56, tegak: 'stretch', jarak: 20, latar: 'lembut', ...o.gaya }, { nama: 'Pembuka' }),

	/** Formulir di layar pertama tanpa foto latar. */
	pembukaFormTerang: (/** @type {O} */ o = {}) => bagian([
		kolom([...(o.label ? [L(o.label)] : []), J(o.judul || 'Hitung biayanya dulu, putuskan kemudian', o.ukuran || 60, {}, 'h1'), T(o.teks || 'Isi tiga pertanyaan, rinciannya kami kirim lewat WhatsApp.', { ukuran: 19, lebar: 500 }), el('daftar', poin(o.poin || ['Gratis dan tanpa ikatan', 'Dibalas di jam kerja', 'Rincian tertulis']), { ukuran: 17, marAtas: 6 })], 7, { jarak: 22, tegak: 'center' }),
		kolom([J(o.judulForm || 'Minta rincian', 25, {}, 'p'), umum(el('formulir', o.form || { kolom: [isian('Nama', 'nama', true), isian('Nomor WhatsApp', 'telepon', true, { isian: '08…' }), isian('Kebutuhan', 'panjang')], tombol: 'Kirim', catatan: 'Data hanya dipakai untuk menghubungi kamu.' }))], 5, { latar: 'latar', warna: 'teks', padX: 34, padY: 36, padXHp: 22, padYHp: 26, sudut: o.sudut ?? 18, garis: 1, bayang: 2, tegak: 'center' })
	], { padAtas: 88, padBawah: 88, jarak: 72, latar: 'lembut', tegak: 'stretch', ...o.gaya }, { nama: 'Pembuka', jangkar: 'form' }),

	/** Foto selebar layar, lalu judul dan ajakan berdampingan di bawahnya. */
	pembukaTepi: (/** @type {O} */ o = {}) => bagian([
		kolom([], 12, { gambar: foto(o.gambar || 'kolam-laut'), tinggi: o.tinggi || 520, tinggiHp: 280, padX: 0, marBawah: 56, marBawahHp: 28 }),
		kolom([J(o.judul || 'Ruang yang memberi jeda', o.ukuran || 72, { spasi: 1.03, huruf: -2 }, 'h1')], 7),
		kolom([T(o.teks || 'Satu paragraf pendek yang menjelaskan apa yang kamu tawarkan.', { ukuran: 18, lebar: 420 }), TB(o.tombol || 'Mulai dari sini', o.aksi || ke('layanan'), { varian: o.varian || 'isi' })], 5, { jarak: 20, padX: 40, padXHp: 20, tegak: 'end' })
	], { lebar: 'tepi', padAtas: 0, padBawah: 64, padAtasHp: 0, jarak: 0, tegak: 'end', ...o.gaya }, { nama: 'Pembuka' }),

	/** Dua pilihan besar berdampingan, masing-masing dengan tombolnya. */
	pembukaDua: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Mau dimakan di sini atau dibawa pulang?', o.ukuran || 54, TENGAH, 'h1'), ...(o.teks ? [T(o.teks, { ukuran: 18, lebar: 600, ...TENGAH })] : [])], 12, { jarak: 14, marBawah: 20 }),
		...(o.butir || [['meja-makan', 'Makan di tempat', 'Pesan meja'], ['nasi-goreng', 'Bawa pulang', 'Lihat menu']]).map((/** @type {any} */ [g, judul, tombol, teks, aksi]) => kolom([J(judul, 40, {}, 'h2'), ...(teks ? [T(teks, { ukuran: 17 })] : []), TB(tombol, aksi || o.aksi || wa(`Halo, saya tertarik dengan ${judul}`), { varian: 'garis' }, { marAtas: 8 })], 6, { gambar: foto(g), warna: '#ffffff', latar: '#1b2022', gelap: 78, gelapArah: 'bawah', gelapWarna: o.gelapWarna || '#0d1110', tinggi: 520, tinggiHp: 340, padX: 40, padY: 40, padXHp: 22, padYHp: 24, sudut: o.sudut ?? 22, tegak: 'end', jarak: 8, sorot: 'naik' }))
	], { lebar: 'lebar', padAtas: 64, padBawah: 64, jarak: 20, tegak: 'stretch', ...o.gaya }, { nama: 'Pembuka' }),

	/** Huruf raksasa yang bertumpuk dengan foto produk di tengah. */
	pembukaPoster: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Ringan', o.ukuran || 190, { ...TENGAH, huruf: -6, spasi: 0.9, ukuranHp: o.ukuranHp || 76 }, 'h1')], 12, { marBawah: o.tumpuk ?? -6, marBawahHp: o.tumpukHp ?? 14 }),
		kolom([G(o.gambar || 'sepeda', o.rasio || '16/9', { sudut: o.sudut ?? 24, lebar: o.lebar || 820, ...TENGAH })], 12, { lapis: 2 }),
		kolom([T(o.teks || 'Satu kalimat tentang produknya.', { ukuran: 20, lebar: 560, ...TENGAH }), TB(o.tombol || 'Lihat detail', o.aksi || ke('harga'), { ukuran: 'l', varian: o.varian || 'isi' }, TENGAH)], 12, { jarak: 20, marAtas: 30 })
	], { padAtas: 72, padBawah: 88, jarak: 0, latar: 'lembut', ...o.gaya }, { nama: 'Pembuka' }),

	/** Teks dan foto tinggi, dengan deretan angka atau fakta di bawah judul. */
	pembukaFakta: (/** @type {O} */ o = {}) => bagian([
		kolom([...(o.label ? [L(o.label)] : []), J(o.judul || 'Kos tenang dekat kampus', o.ukuran || 64, {}, 'h1'), T(o.teks || 'Tulis hal terpenting yang membedakan tempatmu.', { ukuran: 18, lebar: 480 }), TB(o.tombol || 'Tanya kamar', o.aksi || wa('Halo, saya mau tanya kamar'), { ukuran: 'l' }), el('pemisah', {}, { marAtas: 18 }), umum(el('daftarHarga', { butir: (o.fakta || [['Luas kamar', '3 × 4 m'], ['Mulai', 'Rp 900.000/bulan'], ['Ke kampus', '5 menit jalan kaki']]).map((/** @type {string[]} */ [nama, harga]) => ({ nama, harga, ket: '' })) }, { ukuran: 17 }))], 6, { jarak: 20, tegak: 'center' }),
		kolom([], 6, { gambar: foto(o.gambar || 'kamar'), tinggi: 640, tinggiHp: 320, sudut: o.sudut ?? 24 })
	], { padAtas: 48, padBawah: 48, jarak: 64, tegak: 'stretch', ...o.gaya }, { nama: 'Pembuka' }),

	/** Undangan: foto lengkung di tengah dan nama dengan huruf tulisan tangan. */
	pembukaUndangan: (/** @type {O} */ o = {}) => bagian([kolom([
		T(o.atas || 'Kami mengundang kamu ke pernikahan', { ukuran: 17, ...TENGAH }),
		J(o.judul || 'Nama & Nama', o.ukuran || 84, { ...TENGAH, font: o.font || 'Dancing Script', spasi: 1.1, ukuranHp: 52 }, 'h1'),
		G(o.gambar || 'pengantin', '3/4', { lebar: 380, lebarHp: 260, bentuk: o.bentuk || 'kubah', ...TENGAH }),
		J(o.tanggal || 'Sabtu, tulis tanggalnya', 26, { ...TENGAH, marAtas: 10 }, 'p'), T(o.tempat || 'Tulis nama gedung dan kotanya', { ukuran: 17, ...TENGAH }),
		TB(o.tombol || 'Konfirmasi kehadiran', o.aksi || ke('form'), { varian: o.varian || 'isi' }, { ...TENGAH, marAtas: 8 })
	], 12, { jarak: 16 })], { lebar: 'sempit', padAtas: 72, padBawah: 88, latar: 'lembut', ...o.gaya }, { nama: 'Pembuka' }),

	/** Foto tinggi di satu sisi, daftar harga panjang di sisi lain. */
	menuFoto: (/** @type {O} */ o = {}) => {
		const f = kolom([], 5, { gambar: foto(o.gambar || 'hidangan'), tinggi: 560, tinggiHp: 280, sudut: o.sudut ?? 20 });
		const t = kolom([J(o.judul || 'Menu hari ini', 42), ...(o.teks ? [T(o.teks)] : []), el('daftarHarga', { butir: (o.butir || [['Nasi goreng kampung', 'Rp 28.000', 'Telur, ayam suwir, acar'], ['Laksa udang', 'Rp 34.000', 'Santan encer, taoge, bihun'], ['Sate ayam', 'Rp 30.000', 'Tujuh tusuk dan lontong'], ['Es teh serai', 'Rp 12.000', 'Bisa tanpa gula'], ['Kue keping cokelat', 'Rp 15.000', 'Isi tiga']]).map((/** @type {string[]} */ [nama, harga, ket]) => ({ nama, harga, ket: ket || '' })) }, { ukuran: 18, marAtas: 8 }), ...(o.tombol ? [TB(o.tombol, o.aksi || wa('Halo, saya mau pesan'), { varian: 'garis' }, { marAtas: 8 })] : [])], 7, { jarak: 18, tegak: 'center' });
		return bagian(o.balik ? [t, f] : [f, t], { jarak: 64, tegak: 'stretch', ...o.gaya }, { nama: 'Daftar harga', jangkar: o.jangkar || 'menu' });
	},

	/** Dua baris foto dan cerita yang berselang-seling. */
	selang: (/** @type {O} */ o = {}) => {
		const d = o.butir || [['bahan-masak', 'Belanja tiap subuh', 'Sayur dan ikan dipilih langsung di pasar, tidak menginap di kulkas.'], ['koki', 'Dimasak setelah dipesan', 'Kamu menunggu sedikit lebih lama, tapi piringnya datang panas.']];
		const F = (/** @type {number} */ i) => kolom([G(d[i][0], o.rasio || '4/3', { sudut: o.sudut ?? 18 })], 6);
		const K = (/** @type {number} */ i) => kolom([J(d[i][1], 38, {}, 'h3'), T(d[i][2], { ukuran: 17, lebar: 460 })], 6, { tegak: 'center', jarak: 14 });
		return bagian([...(o.judul ? [kepala(o, '')] : []), F(0), K(0), K(1), F(1)], { jarak: 56, tegak: 'stretch', ...o.gaya }, { nama: 'Cerita berselang' });
	},

	/** Tiga kartu berwarna dengan judul besar. */
	kartuWarna: (/** @type {O} */ o = {}) => bagian([
		...(o.judul ? [kepala({ kiri: true, ...o }, '')] : []),
		...(o.butir || [['truk', 'Diantar sore ini', 'Pesan sebelum jam dua siang.'], ['dompet', 'Bayar saat barang sampai', 'Berlaku untuk dalam kota.'], ['perisai', 'Tukar dalam tujuh hari', 'Selama label belum dilepas.']]).map((/** @type {string[]} */ [ikon, judul, teks], /** @type {number} */ i, /** @type {any[]} */ d) => {
			const [latar, warna] = [['utama', 'latar'], ['aksen', o.diAksen || 'latar'], ['lembut', 'teks']][i % 3];
			return kolom([umum(el('ikon', { ikon, bentuk: 'polos', besar: 40 }, { warna })), kolomTeks(judul, teks)].flat(), lebarBagi(d.length), { latar, warna, tinggi: 300, tinggiHp: 200, padX: 32, padY: 32, padXHp: 24, padYHp: 26, sudut: o.sudut ?? 22, tegak: 'space-between', jarak: 12 });
		})
	], { jarak: 18, tegak: 'stretch', ...o.gaya }, { nama: 'Kartu warna', jangkar: 'keunggulan' }),

	/** Satu penawaran saja: isi paket di kiri, harga dan tombol di kanan. */
	satuHarga: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Satu harga, semua sudah termasuk', 40), T(o.teks || 'Tidak ada pilihan yang membingungkan.'), el('daftar', poin(o.poin || ['Tulis isi pertama', 'Tulis isi kedua', 'Tulis isi ketiga', 'Tulis isi keempat']), { ukuran: 17, marAtas: 8 })], 7, { padX: 56, padY: 56, padXHp: 24, padYHp: 32, latar: 'lembut', warna: 'teks', sudut: o.sudut ?? 24, jarak: 16 }),
		kolom([T(o.ket || 'Sekali bayar', { ukuran: 16, ...TENGAH }), J(o.harga || 'Rp 499.000', 56, { ...TENGAH, ukuranHp: 42 }, 'p'), ...(o.catatan ? [T(o.catatan, { ukuran: 15, ...TENGAH })] : []), TB(o.tombol || 'Ambil sekarang', o.aksi || wa('Halo, saya mau ambil paketnya'), { ukuran: 'l', varian: o.varian || 'aksen', penuh: true }, { marAtas: 12 })], 5, { latar: 'utama', warna: 'latar', padX: 44, padY: 56, padXHp: 24, padYHp: 36, sudut: o.sudut ?? 24, tegak: 'center', jarak: 8 })
	], { jarak: 14, tegak: 'stretch', ...o.gaya }, { nama: 'Satu harga', jangkar: 'harga' }),

	/** Empat foto menyambung selebar layar. */
	pitaFoto: (/** @type {O} */ o = {}) => bagian((o.gambar || ['kopi', 'croissant', 'kafe', 'kue-keping']).map((/** @type {string} */ g, /** @type {number} */ _, /** @type {any[]} */ d) => ({ ...kolom([], lebarBagi(d.length), { gambar: foto(g), tinggi: o.tinggi || 360, tinggiHp: d.length > 1 ? 190 : 260, padX: 0 }), lebarHp: d.length > 1 ? 6 : 12 })), { lebar: 'tepi', padAtas: 0, padBawah: 0, padAtasHp: 0, padBawahHp: 0, jarak: 0, tegak: 'stretch', ...o.gaya }, { nama: 'Pita foto' }),

	/** Foto setengah layar dan kutipan besar di bidang warna. */
	kutipanFoto: (/** @type {O} */ o = {}) => {
		const f = kolom([], 6, { gambar: foto(o.gambar || 'juru-masak'), tinggi: 540, tinggiHp: 320, padX: 0 });
		const t = kolom([el('kutipan', { teks: o.teks || 'Kami tidak punya resep rahasia. Yang ada, bahan bagus dan api yang sabar.', sumber: o.sumber || 'Nama dan jabatan' }, { ukuran: 34 })], 6, { padX: 72, padY: 72, padXHp: 24, padYHp: 44, tegak: 'center' });
		return bagian(o.balik ? [t, f] : [f, t], { lebar: 'tepi', padAtas: 0, padBawah: 0, padAtasHp: 0, padBawahHp: 0, jarak: 0, tegak: 'stretch', latar: 'utama', teks: 'latar', ...o.gaya }, { nama: 'Kutipan berfoto' });
	},

	/** Orang di balik usaha: foto, nama, keahlian. */
	profil: (/** @type {O} */ o = {}) => {
		const f = kolom([G(o.gambar || 'wanita-bisnis', '4/5', { sudut: o.sudut ?? 20, bentuk: o.bentuk || '' })], 5);
		const t = kolom([J(o.judul || 'Kenalan dulu', 44), T(o.teks || 'Tulis nama, latar belakang, dan alasan kamu mengerjakan ini.', { ukuran: 18, lebar: 540 }), el('linimasa', { butir: (o.butir || [['Tahun', 'Pendidikan atau pelatihan', 'Nama sekolah atau lembaga'], ['Tahun', 'Pengalaman', 'Tempat dan peranmu'], ['Kini', 'Yang kamu kerjakan', 'Bidang utama']]).map((/** @type {string[]} */ [waktu, judul, teks]) => ({ waktu, judul, teks })) }, { marAtas: 12 }), ...(o.tombol ? [TB(o.tombol, o.aksi || wa(), { varian: 'garis' })] : [])], 7, { jarak: 18, tegak: 'center' });
		return bagian(o.balik ? [t, f] : [f, t], { jarak: 72, tegak: 'stretch', ...o.gaya }, { nama: 'Profil', jangkar: 'profil' });
	},

	/** Rincian barang dalam bentuk daftar dua kolom. */
	rincian: (/** @type {O} */ o = {}) => bagian([
		kolom([J(o.judul || 'Rincian', 40), ...(o.teks ? [T(o.teks)] : [])], 4, { jarak: 14 }),
		kolom([el('daftarHarga', { butir: (o.butir || [['Bahan', 'Tulis bahannya'], ['Ukuran', '30 × 20 × 10 cm'], ['Berat', '650 gram'], ['Garansi', '12 bulan']]).map((/** @type {string[]} */ [nama, harga, ket]) => ({ nama, harga, ket: ket || '' })) }, { ukuran: 18 })], 8)
	], { jarak: 56, ...o.gaya }, { nama: 'Rincian', jangkar: 'rincian' }),

	/** Tiga jadwal dalam kartu, untuk kelas, keberangkatan, atau pentas. */
	kartuJadwal: (/** @type {O} */ o = {}) => bagian([
		kepala({ kiri: true, ...o }, 'Jadwal terdekat'),
		...(o.butir || [['Tulis tanggal', 'Kelas dasar', 'Sabtu, 09.00 sampai 12.00'], ['Tulis tanggal', 'Kelas lanjutan', 'Minggu, 13.00 sampai 16.00'], ['Tulis tanggal', 'Kelas anak', 'Minggu, 09.00 sampai 11.00']]).map((/** @type {string[]} */ [waktu, judul, teks], /** @type {number} */ _, /** @type {any[]} */ d) => kolom([T(waktu, { ukuran: 15, tebal: 700, warna: 'utama' }), J(judul, 26, {}, 'h3'), T(teks, { ukuran: 16 }), TB(o.tombol || 'Daftar', o.aksi || ke('form'), { varian: 'garis', ukuran: 's' }, { marAtas: 14 })], lebarBagi(d.length), { ...KARTU, jarak: 8 }))
	], { latar: 'lembut', jarak: 22, tegak: 'stretch', ...o.gaya }, { nama: 'Kartu jadwal', jangkar: 'jadwal' }),

	/** Tanya jawab satu kolom di tengah. */
	faqTengah: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Pertanyaan yang sering masuk'), kolom([el('faq', { butir: (o.butir || [['Berapa lama pengerjaannya?', 'Tulis perkiraan waktumu.'], ['Bisa minta ubah setelah jadi?', 'Tulis aturan perbaikannya.'], ['Bagaimana cara bayarnya?', 'Transfer, QRIS, atau tunai.']]).map((/** @type {string[]} */ [tanya, jawab]) => ({ tanya, jawab })) }, { ukuran: 18 })])], { lebar: 'sempit', ...o.gaya }, { nama: 'Tanya jawab', jangkar: 'faq' }),

	/** Ajakan dalam bingkai foto membulat. */
	ajakanBingkai: (/** @type {O} */ o = {}) => bagian([kolom([J(o.judul || 'Mau lihat langsung dulu?', 50, TENGAH), T(o.teks || 'Buat janji, kami siapkan tempat dan tehnya.', { ukuran: 18, lebar: 520, ...TENGAH }), TB(o.tombol || 'Buat janji', o.aksi || wa(), { ukuran: 'l', varian: o.varian || 'aksen' }, { ...TENGAH, marAtas: 8 })], 12, { gambar: foto(o.gambar || 'ruang-boho'), latar: '#1b2022', warna: '#ffffff', gelap: o.gelap ?? 62, gelapWarna: o.gelapWarna || '#0d1110', tinggi: 440, tinggiHp: 360, padX: 48, padY: 64, padXHp: 22, padYHp: 40, sudut: o.sudut ?? 28, tegak: 'center', jarak: 14 })], { padAtas: 40, padBawah: 64, ...o.gaya }, { nama: 'Ajakan' }),

	/** Alamat, jam, dan kontak dalam tiga kolom teks besar tanpa kartu. */
	infoTiga: (/** @type {O} */ o = {}) => bagian((o.butir || [['Alamat', 'Tulis alamat lengkap<br>dan patokan terdekat'], ['Jam buka', 'Senin sampai Sabtu<br>09.00–21.00'], ['Pesan', 'Tulis nomor WhatsApp<br>dan akun Instagram']]).map((/** @type {string[]} */ [judul, teks]) => kolom([umum(T(judul, { ukuran: 15, tebal: 700, warna: o.warnaJudul || 'utama' })), T(teks, { ukuran: 22 })], 4, { jarak: 8 })), { jarak: 48, padAtas: 72, padBawah: 72, ...o.gaya }, { nama: 'Info singkat', jangkar: 'kontak' }),

	/** Penutup dengan nama usaha sebesar halaman. */
	kakiBesar: (/** @type {O} */ o = {}) => bagian([
		kolom([T(o.teks || 'Alamat usaha dan jam buka', { ukuran: 16 })], 7), kolom([umum(el('sosial', {}, { rata: 'right', rataHp: 'left' }))], 5),
		kolom([umum(J(o.nama || 'Nama Usaha', o.ukuran || 120, { huruf: -4, spasi: 1, ukuranHp: 46 }, 'p'))], 12, { marAtas: 40 })
	], { latar: 'teks', teks: 'latar', padAtas: 64, padBawah: 40, jarak: 20, ...o.gaya }, { nama: 'Kaki halaman' }),

	// ── Penutup ───────────────────────────────────────────────────────────
	lokasi: (/** @type {O} */ o = {}) => bagian([kolom([o.judul ? J(o.judul, 42) : umum(J('Kunjungi kami', 42)), el('daftar', { ikon: 'jam', ...poin(o.jam || ['Senin sampai Jumat, 09.00–20.00', 'Sabtu dan Minggu, 10.00–22.00']) }), el('daftar', { ikon: 'lokasi', ...poin([o.alamat || 'Tulis alamat lengkap usahamu']) }), ...(o.tanpaWa ? [] : [TB('Tanya lewat WhatsApp', wa(), { varian: 'garis', ikon: 'whatsapp' })])], 5, { jarak: 20 }), kolom([umum(el('peta', { tinggi: 400 }))], 7)], { tegak: 'center', jarak: 56, ...o.gaya }, { nama: 'Lokasi', jangkar: 'lokasi' }),

	kontakKartu: (/** @type {O} */ o = {}) => bagian([kepala(o, 'Hubungi kami'), ...[['telepon', 'Telepon', 'Tulis nomor telepon dan jam layanannya.'], ['surat', 'Email', 'Tulis alamat email usahamu.'], ['lokasi', 'Datang langsung', 'Tulis alamat dan patokan terdekat.']].map(([ikon, judul, teks]) => kolom([el('kotak', { ikon, judul, teks }, TENGAH)], 4, KARTU))], { tegak: 'stretch', jarak: 24, latar: 'lembut', ...o.gaya }, { nama: 'Kontak', jangkar: 'kontak' }),

	kaki: (/** @type {O} */ o = {}) => bagian([kolom([umum(J(o.nama || 'Nama Usaha', 20, {}, 'p')), T('Alamat usaha dan jam buka', { ukuran: 15 })], 7, { jarak: 6 }), kolom([umum(el('sosial', {}, { rata: 'right', rataHp: 'left' }))], 5)], { latar: 'teks', teks: 'latar', padAtas: 44, padBawah: 44, tegak: 'center', ...o.gaya }, { nama: 'Kaki halaman' }),

	kakiLengkap: (/** @type {O} */ o = {}) => bagian([
		kolom([umum(J(o.nama || 'Nama Usaha', 28, {}, 'p')), T(o.teks || 'Satu kalimat tentang usahamu.', { ukuran: 15, lebar: 320 }), umum(el('sosial', {}, { marAtas: 8 }))], 5, { jarak: 10 }),
		kolom([umum(J('Jam buka', 16, {}, 'p')), T('Senin sampai Jumat 09.00–20.00<br>Sabtu dan Minggu 10.00–22.00', { ukuran: 15 })], 4, { jarak: 10 }),
		kolom([umum(J('Kontak', 16, {}, 'p')), T('Alamat lengkap<br>Nomor telepon', { ukuran: 15 })], 3, { jarak: 10 })
	], { latar: 'teks', teks: 'latar', padAtas: 72, padBawah: 64, jarak: 48, ...o.gaya }, { nama: 'Kaki halaman' })
};
/** Semua blok; jangkar bisa diganti lewat o.jangkar supaya menu dan tombol punya tujuan. */
export const B = /** @type {typeof isi} */ (Object.fromEntries(Object.entries(isi).map(([k, f]) => [k, (/** @type {O} */ o = {}) => Object.assign(f(o), o.jangkar ? { jangkar: o.jangkar } : {})])));

const kel = (/** @type {string} */ grup, /** @type {[keyof typeof isi, string][]} */ d) => d.map(([kunci, nama]) => ({ kunci, nama, grup }));
/** @type {{ kunci: keyof typeof isi, nama: string, grup: string }[]} */
export const BLOK = [
	...kel('Pembuka', [['pembukaFoto', 'Foto satu layar'], ['pembukaBelah', 'Belah dua'], ['pembuka', 'Teks dan foto'], ['pembukaKolase', 'Kolase foto'], ['pembukaMinimal', 'Judul besar'], ['pembukaForm', 'Dengan formulir'], ['pembukaProduk', 'Satu produk'], ['pembukaTengah', 'Teks di tengah'], ['pembukaVideo', 'Dengan video'], ['pembukaBingkai', 'Foto berbingkai'], ['pembukaPilar', 'Empat foto tinggi'], ['pembukaMajalah', 'Gaya majalah'], ['pembukaKartu', 'Kartu di atas foto'], ['pembukaKisi', 'Teks dan dua foto'], ['pembukaFormTerang', 'Formulir terang'], ['pembukaTepi', 'Foto lebar lalu judul'], ['pembukaDua', 'Dua pilihan'], ['pembukaPoster', 'Poster'], ['pembukaFakta', 'Dengan rincian'], ['pembukaUndangan', 'Undangan'], ['navigasi', 'Menu atas'], ['navigasiTengah', 'Menu tengah'], ['pengumuman', 'Bilah pengumuman']]),
	...kel('Isi', [['kartuLayanan', 'Kartu layanan'], ['bento', 'Kotak foto'], ['keunggulan', 'Keunggulan, kartu'], ['keunggulanSamping', 'Keunggulan, dua kolom'], ['keunggulanFoto', 'Keunggulan, foto tengah'], ['fotoTeks', 'Foto dan teks'], ['fotoTumpuk', 'Foto bertumpuk'], ['fotoPenuh', 'Foto lebar dan kartu'], ['tab', 'Tab berfoto'], ['langkah', 'Langkah'], ['langkahFoto', 'Tahapan dengan foto'], ['jadwal', 'Susunan acara'], ['kutipan', 'Kutipan'], ['angka', 'Angka penting'], ['kemajuan', 'Kuota'], ['berjalan', 'Teks berjalan'], ['selang', 'Cerita berselang'], ['kartuWarna', 'Kartu warna'], ['kutipanFoto', 'Kutipan berfoto'], ['profil', 'Profil'], ['rincian', 'Rincian barang'], ['kartuJadwal', 'Kartu jadwal'], ['tim', 'Tim'], ['faq', 'Tanya jawab'], ['faqTengah', 'Tanya jawab, tengah']]),
	...kel('Foto', [['galeri', 'Galeri kisi'], ['galeriMozaik', 'Galeri mozaik'], ['galeriGeser', 'Galeri geser'], ['pitaFoto', 'Pita foto'], ['banding', 'Sebelum dan sesudah'], ['video', 'Video'], ['logo', 'Deret logo']]),
	...kel('Jualan', [['produk', 'Produk toko'], ['produkGeser', 'Produk geser'], ['produkDaftar', 'Produk daftar'], ['harga', 'Paket harga'], ['daftarHarga', 'Daftar menu dan harga'], ['menuFoto', 'Menu dengan foto'], ['satuHarga', 'Satu harga'], ['tabel', 'Tabel banding'], ['promo', 'Hitung mundur'], ['kupon', 'Kode kupon'], ['garansi', 'Garansi'], ['testimoni', 'Testimoni'], ['ulasanGeser', 'Ulasan geser']]),
	...kel('Ajakan', [['ajakan', 'Ajakan polos'], ['ajakanFoto', 'Ajakan dengan foto'], ['ajakanKartu', 'Ajakan dua kartu'], ['ajakanBingkai', 'Ajakan berbingkai'], ['formulir', 'Formulir'], ['formulirFoto', 'Formulir dengan foto'], ['daftarTunggu', 'Daftar kabar'], ['popup', 'Popup penawaran'], ['bilah', 'Bilah pesan di bawah']]),
	...kel('Penutup', [['lokasi', 'Lokasi dan jam'], ['kontakKartu', 'Kartu kontak'], ['infoTiga', 'Info tiga kolom'], ['kakiLengkap', 'Kaki lengkap'], ['kakiBesar', 'Kaki nama besar'], ['kaki', 'Kaki ringkas']])
];
