/**
 * Isian panel kanan per jenis elemen. Setiap isian: { k: kunci pada data, jenis, label, … }.
 * jenis: teks | panjang | geser | segmen | pilih | saklar | warna | gambar | aksi | ikon | waktu | larik | produk
 */
const rasio = [['asli', 'Asli'], ['1/1', 'Kotak'], ['4/3', '4:3'], ['16/9', '16:9'], ['3/4', '3:4'], ['9/16', '9:16']];
const T = (/** @type {string} */ k, /** @type {string} */ label, /** @type {any} */ lain = {}) => ({ k, jenis: 'teks', label, ...lain });

/** @type {Record<string, any[]>} */
export const SKEMA = {
	judul: [{ k: 'tag', jenis: 'segmen', label: 'Tingkat', pilihan: [['h1', 'H1'], ['h2', 'H2'], ['h3', 'H3'], ['p', 'Biasa']], bantu: 'Pakai H1 sekali saja, untuk judul utama.' }],
	teks: [],
	tombol: [T('teks', 'Tulisan'), { k: 'aksi', jenis: 'aksi', label: 'Saat diklik' }, { k: 'varian', jenis: 'segmen', label: 'Gaya', pilihan: [['isi', 'Utama'], ['aksen', 'Aksen'], ['garis', 'Garis'], ['tautan', 'Teks']] }, { k: 'ukuran', jenis: 'segmen', label: 'Ukuran', pilihan: [['s', 'Kecil'], ['m', 'Sedang'], ['l', 'Besar']] }, { k: 'ikon', jenis: 'ikon', label: 'Ikon' }, { k: 'penuh', jenis: 'saklar', label: 'Selebar kolom' }, { k: 'tabBaru', jenis: 'saklar', label: 'Buka di tab baru' }],
	gambar: [{ k: 'src', jenis: 'gambar', label: 'Gambar' }, T('alt', 'Keterangan gambar', { bantu: 'Dibaca Google dan pembaca layar.' }), { k: 'rasio', jenis: 'pilih', label: 'Bentuk', pilihan: rasio }, { k: 'pas', jenis: 'segmen', label: 'Isi bingkai', pilihan: [['cover', 'Penuhi'], ['contain', 'Utuh']] }, T('tautan', 'Tautan saat diklik', { contoh: 'https://…' })],
	video: [T('url', 'Tautan video', { contoh: 'YouTube, Vimeo, atau .mp4' }), { k: 'sampul', jenis: 'gambar', label: 'Gambar sampul' }],
	daftar: [{ k: 'ikon', jenis: 'ikon', label: 'Ikon' }, { k: 'butir', jenis: 'larik', label: 'Poin', nama: 'Poin', baru: { teks: 'Poin baru' }, isi: [T('teks', 'Teks')] }],
	lencana: [T('teks', 'Tulisan'), { k: 'ikon', jenis: 'ikon', label: 'Ikon' }],
	pemisah: [{ k: 'tebal', jenis: 'geser', label: 'Tebal garis', min: 1, maks: 12 }],
	jarak: [{ k: 'tinggi', jenis: 'geser', label: 'Tinggi', min: 0, maks: 240 }],
	kotak: [{ k: 'ikon', jenis: 'ikon', label: 'Ikon' }, T('judul', 'Judul'), { k: 'teks', jenis: 'panjang', label: 'Teks' }, { k: 'letak', jenis: 'segmen', label: 'Letak ikon', pilihan: [['atas', 'Di atas'], ['kiri', 'Di kiri']] }],
	statistik: [T('angka', 'Angka'), T('label', 'Keterangan')],
	testimoni: [{ k: 'teks', jenis: 'panjang', label: 'Ulasan' }, T('nama', 'Nama'), T('peran', 'Keterangan', { contoh: 'Kota atau pekerjaan' }), { k: 'foto', jenis: 'gambar', label: 'Foto' }, { k: 'bintang', jenis: 'geser', label: 'Bintang', min: 0, maks: 5 }],
	faq: [{ k: 'butir', jenis: 'larik', label: 'Pertanyaan', nama: 'Pertanyaan', baru: { tanya: 'Pertanyaan baru?', jawab: 'Tulis jawabannya.' }, isi: [T('tanya', 'Pertanyaan'), { k: 'jawab', jenis: 'panjang', label: 'Jawaban' }] }],
	galeri: [{ k: 'gambar', jenis: 'larik', label: 'Foto', nama: 'Foto', baru: { src: '', alt: '' }, isi: [{ k: 'src', jenis: 'gambar', label: 'Foto' }, T('alt', 'Keterangan')] }, { k: 'kolom', jenis: 'geser', label: 'Jumlah kolom', min: 1, maks: 6 }, { k: 'rasio', jenis: 'pilih', label: 'Bentuk', pilihan: rasio }],
	harga: [T('nama', 'Nama paket'), T('harga', 'Harga'), T('coret', 'Harga coret', { bantu: 'Isi hanya bila harga itu memang pernah berlaku.' }), T('satuan', 'Satuan', { contoh: '/ bulan' }), T('label', 'Label'), { k: 'unggulan', jenis: 'saklar', label: 'Tonjolkan paket ini' }, { k: 'butir', jenis: 'larik', label: 'Isi paket', nama: 'Isi', baru: { teks: 'Isi baru' }, isi: [T('teks', 'Teks')] }, T('tombol', 'Tulisan tombol'), { k: 'aksi', jenis: 'aksi', label: 'Saat diklik' }],
	produk: [{ k: 'sumber', jenis: 'segmen', label: 'Produk', pilihan: [['semua', 'Terbaru'], ['pilih', 'Pilih sendiri']] }, { k: 'ids', jenis: 'produk', label: 'Produk dipilih', bila: (/** @type {any} */ d) => d.sumber === 'pilih' }, { k: 'jumlah', jenis: 'geser', label: 'Jumlah tampil', min: 1, maks: 24, bila: (/** @type {any} */ d) => d.sumber !== 'pilih' }, { k: 'kolom', jenis: 'geser', label: 'Jumlah kolom', min: 1, maks: 5 }, T('tombol', 'Tulisan tombol'), { k: 'aksi', jenis: 'segmen', label: 'Tombol membuka', pilihan: [['toko', 'Pembayaran toko'], ['wa', 'WhatsApp']] }, { k: 'tampilStok', jenis: 'saklar', label: 'Tampilkan stok' }],
	hitung: [{ k: 'sampai', jenis: 'waktu', label: 'Berakhir pada (WIB)' }, T('selesai', 'Teks setelah berakhir')],
	formulir: [
		{ k: 'kolom', jenis: 'larik', label: 'Isian', nama: 'Isian', baru: { label: 'Isian baru', jenis: 'teks', wajib: false, isian: '', pilihan: '' }, isi: [T('label', 'Label'), { k: 'jenis', jenis: 'pilih', label: 'Jenis', pilihan: [['nama', 'Nama'], ['telepon', 'Nomor WhatsApp'], ['email', 'Email'], ['teks', 'Teks pendek'], ['panjang', 'Teks panjang'], ['pilihan', 'Pilihan'], ['angka', 'Angka'], ['tanggal', 'Tanggal'], ['setuju', 'Kotak persetujuan']] }, { k: 'pilihan', jenis: 'panjang', label: 'Daftar pilihan (satu per baris)', bila: (/** @type {any} */ d) => d.jenis === 'pilihan' }, T('isian', 'Contoh isian', { bila: (/** @type {any} */ d) => !['pilihan', 'setuju', 'tanggal'].includes(d.jenis) }), { k: 'wajib', jenis: 'saklar', label: 'Wajib diisi' }] },
		T('tombol', 'Tulisan tombol'), { k: 'sukses', jenis: 'panjang', label: 'Pesan setelah terkirim' }, { k: 'lanjut', jenis: 'segmen', label: 'Lalu buka', pilihan: [['', 'Tetap di sini'], ['wa', 'WhatsApp'], ['url', 'Tautan']] },
		T('nilai', 'Nomor atau tautan', { bila: (/** @type {any} */ d) => !!d.lanjut, bantu: 'Nomor boleh kosong bila sama dengan nomor halaman.' }), { k: 'catatan', jenis: 'panjang', label: 'Catatan kecil di bawah tombol' }
	],
	sosial: [{ k: 'butir', jenis: 'larik', label: 'Akun', nama: 'Akun', baru: { jenis: 'instagram', url: '' }, isi: [{ k: 'jenis', jenis: 'pilih', label: 'Media', pilihan: [['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['facebook', 'Facebook'], ['youtube', 'YouTube'], ['whatsapp', 'WhatsApp'], ['surat', 'Email'], ['dunia', 'Situs web']] }, T('url', 'Tautan', { contoh: 'https://…' })] }],
	menu: [{ k: 'butir', jenis: 'larik', label: 'Tautan', nama: 'Tautan', baru: { teks: 'Menu', tautan: '#' }, isi: [T('teks', 'Tulisan'), T('tautan', 'Tujuan', { contoh: '#produk atau https://…' })] }],
	peta: [{ k: 'alamat', jenis: 'panjang', label: 'Alamat atau nama tempat' }, { k: 'tinggi', jenis: 'geser', label: 'Tinggi', min: 160, maks: 700 }]
};

const G = (/** @type {string} */ k, /** @type {string} */ label, /** @type {number} */ min, /** @type {number} */ maks, /** @type {any} */ lain = {}) => ({ k, jenis: 'geser', label, min, maks, kosong: true, ...lain });
const RATA = [['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']];

/** Isian gaya elemen dan kolom, dikelompokkan. @type {Record<string, any[]>} */
export const GAYA = {
	Teks: [G('ukuran', 'Ukuran huruf', 10, 120), G('ukuranHp', 'Ukuran di HP', 10, 80, { bantu: 'Kosong = disesuaikan otomatis.' }), { k: 'tebal', jenis: 'segmen', label: 'Ketebalan', pilihan: [['', 'Asli'], [400, 'Tipis'], [500, 'Sedang'], [700, 'Tebal'], [800, 'Ekstra']] }, { k: 'rata', jenis: 'segmen', label: 'Rata', pilihan: RATA, lepas: true }, { k: 'rataHp', jenis: 'segmen', label: 'Rata di HP', pilihan: RATA, lepas: true }, { k: 'warna', jenis: 'warna', label: 'Warna teks' }, G('spasi', 'Jarak baris', 0.9, 2.4, { langkah: 0.05 }), G('huruf', 'Jarak huruf', -3, 12, { langkah: 0.1 })],
	Kotak: [{ k: 'latar', jenis: 'warna', label: 'Warna latar' }, G('padY', 'Ruang atas-bawah', 0, 120), G('padX', 'Ruang kiri-kanan', 0, 120), G('sudut', 'Lengkung sudut', 0, 80), G('garis', 'Tebal garis', 0, 8), { k: 'warnaGaris', jenis: 'warna', label: 'Warna garis' }, { k: 'bayang', jenis: 'segmen', label: 'Bayangan', pilihan: [['', 'Tidak'], [1, 'Tipis'], [2, 'Sedang'], [3, 'Kuat']] }, G('lebar', 'Lebar maksimal', 40, 1200)],
	Posisi: [G('marAtas', 'Jarak luar atas', -80, 160), G('marBawah', 'Jarak luar bawah', -80, 160)],
	Tampil: [{ k: 'animasi', jenis: 'segmen', label: 'Muncul saat digulir', pilihan: [['', 'Tidak'], ['muncul', 'Pudar'], ['naik', 'Naik']] }, { k: 'sembunyi', jenis: 'segmen', label: 'Sembunyikan di', pilihan: [['', 'Tidak'], ['hp', 'HP'], ['desktop', 'Komputer']] }]
};

export const GAYA_BAGIAN = {
	Latar: [{ k: 'latar', jenis: 'warna', label: 'Warna' }, { k: 'latar2', jenis: 'warna', label: 'Warna kedua (gradasi)' }, G('arah', 'Arah gradasi', 0, 360, { bila: (/** @type {any} */ g) => !!g.latar2 }), { k: 'gambar', jenis: 'gambar', label: 'Foto latar' }, G('gelap', 'Gelapkan foto', 0, 90, { bila: (/** @type {any} */ g) => !!g.gambar }), { k: 'teks', jenis: 'warna', label: 'Warna teks' }],
	Ukuran: [{ k: 'lebar', jenis: 'pilih', label: 'Lebar isi', pilihan: [['kecil', 'Sangat sempit'], ['sempit', 'Sempit'], ['sedang', 'Sedang'], ['lebar', 'Lebar'], ['penuh', 'Penuh']] }, G('padAtas', 'Ruang atas', 0, 260), G('padBawah', 'Ruang bawah', 0, 260), G('jarak', 'Jarak antarkolom', 0, 120), G('tinggi', 'Tinggi minimal', 0, 1000), { k: 'tegak', jenis: 'segmen', label: 'Sejajarkan kolom', pilihan: [['start', 'Atas'], ['center', 'Tengah'], ['end', 'Bawah'], ['stretch', 'Rata']] }],
	Tampil: [{ k: 'lengket', jenis: 'saklar', label: 'Menempel di atas saat digulir' }, { k: 'duaHp', jenis: 'saklar', label: 'Dua kolom di HP' }, { k: 'balikHp', jenis: 'saklar', label: 'Balik urutan kolom di HP' }, { k: 'sembunyi', jenis: 'segmen', label: 'Sembunyikan di', pilihan: [['', 'Tidak'], ['hp', 'HP'], ['desktop', 'Komputer']] }]
};

export const SUSUNAN = [[12], [6, 6], [4, 8], [8, 4], [4, 4, 4], [3, 3, 3, 3], [3, 6, 3]];
