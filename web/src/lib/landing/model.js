/**
 * Bentuk dokumen landing page (versi 2): halaman → bagian (section) → kolom → elemen.
 * Halaman lama (versi 1: { sections: [{ type, data }] }) diubah otomatis lewat keV2().
 */
import { rapikanGerak } from './gerak.js';
import { angka, bersihkanHtml, gambarAman, lacakAman, nomorWa, urlAman, warnaAman, FONT, PEMBATAS } from './alat.js';

let n = 0;
export const idBaru = () => `${Date.now().toString(36)}${(n++ % 1296).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const AKSI = { jenis: 'jangkar', nilai: 'form', pesan: '' };

/**
 * data = nilai awal sekaligus daftar kunci yang boleh disimpan. item = bentuk isi larik.
 * @type {Record<string, { label: string, ikon: string, grup: string, data: any, gaya?: any, item?: Record<string, any>, html?: string[] }>}
 */
export const ELEMEN = {
	judul: { label: 'Judul', ikon: 'Heading', grup: 'Dasar', data: { html: 'Tulis judul di sini', tag: 'h2' }, gaya: { ukuran: 36 }, html: ['html'] },
	teks: { label: 'Teks', ikon: 'Type', grup: 'Dasar', data: { html: 'Tulis penjelasan singkat di sini.' }, gaya: { ukuran: 17 }, html: ['html'] },
	tombol: { label: 'Tombol', ikon: 'MousePointerClick', grup: 'Dasar', data: { teks: 'Pesan sekarang', aksi: AKSI, varian: 'isi', ikon: '', ukuran: 'm', penuh: false, tabBaru: false } },
	gambar: { label: 'Gambar', ikon: 'Image', grup: 'Dasar', data: { src: '', alt: '', rasio: 'asli', pas: 'cover', tautan: '', besar: false } },
	video: { label: 'Video', ikon: 'Play', grup: 'Dasar', data: { url: '', sampul: '' } },
	daftar: { label: 'Daftar poin', ikon: 'ListChecks', grup: 'Dasar', data: { ikon: 'centang', butir: [{ teks: 'Poin pertama' }, { teks: 'Poin kedua' }, { teks: 'Poin ketiga' }] }, item: { butir: { teks: '' } } },
	lencana: { label: 'Label kecil', ikon: 'Tag', grup: 'Dasar', data: { teks: 'Promo terbatas', ikon: '' } },
	pemisah: { label: 'Garis pemisah', ikon: 'Minus', grup: 'Dasar', data: { tebal: 1 } },
	jarak: { label: 'Jarak kosong', ikon: 'MoveVertical', grup: 'Dasar', data: { tinggi: 40 } },
	kotak: { label: 'Kotak ikon', ikon: 'LayoutGrid', grup: 'Isi', data: { ikon: 'perisai', judul: 'Keunggulan', teks: 'Jelaskan manfaatnya untuk pelanggan.', letak: 'atas' } },
	statistik: { label: 'Angka penting', ikon: 'ChartNoAxesColumn', grup: 'Isi', data: { angka: '100+', label: 'Ganti dengan angka usahamu', naik: true } },
	testimoni: { label: 'Testimoni', ikon: 'Quote', grup: 'Isi', data: { teks: 'Tempel ulasan asli dari pelangganmu di sini.', nama: 'Nama pelanggan', peran: '', foto: '', bintang: 5 } },
	faq: { label: 'Tanya jawab', ikon: 'CircleHelp', grup: 'Isi', data: { butir: [{ tanya: 'Berapa lama pengirimannya?', jawab: 'Tulis jawabanmu di sini.' }, { tanya: 'Bisa bayar di tempat?', jawab: 'Tulis jawabanmu di sini.' }] }, item: { butir: { tanya: '', jawab: '' } } },
	galeri: { label: 'Galeri foto', ikon: 'Images', grup: 'Isi', data: { kolom: 3, rasio: '1/1', tata: 'kisi', besar: true, gambar: [] }, item: { gambar: { src: '', alt: '' } } },
	harga: {
		label: 'Paket harga', ikon: 'BadgeDollarSign', grup: 'Jualan',
		data: { nama: 'Paket', harga: 'Rp 100.000', coret: '', satuan: '', label: '', unggulan: false, butir: [{ teks: 'Isi paket 1' }, { teks: 'Isi paket 2' }], tombol: 'Pilih paket', aksi: { jenis: 'wa', nilai: '', pesan: '' } },
		item: { butir: { teks: '' } }
	},
	produk: { label: 'Produk', ikon: 'ShoppingBag', grup: 'Jualan', data: { sumber: 'semua', ids: [], jumlah: 6, kolom: 3, tata: 'kisi', tombol: 'Beli', aksi: 'toko', tampilStok: true }, item: { ids: '' } },
	hitung: { label: 'Hitung mundur', ikon: 'Timer', grup: 'Jualan', data: { sampai: '', selesai: 'Promo sudah berakhir' } },
	formulir: {
		label: 'Formulir', ikon: 'ClipboardList', grup: 'Jualan',
		data: {
			kolom: [{ label: 'Nama', jenis: 'nama', wajib: true, isian: '', pilihan: '' }, { label: 'Nomor WhatsApp', jenis: 'telepon', wajib: true, isian: '08…', pilihan: '' }, { label: 'Pesan', jenis: 'panjang', wajib: false, isian: '', pilihan: '' }],
			tombol: 'Kirim', sukses: 'Terima kasih, data kamu sudah kami terima.', lanjut: '', nilai: '', catatan: ''
		},
		item: { kolom: { label: '', jenis: 'teks', wajib: false, isian: '', pilihan: '', separuh: false } }
	},
	sosial: { label: 'Media sosial', ikon: 'Share2', grup: 'Lainnya', data: { butir: [{ jenis: 'instagram', url: '' }, { jenis: 'whatsapp', url: '' }] }, item: { butir: { jenis: 'instagram', url: '' } } },
	menu: { label: 'Menu tautan', ikon: 'Menu', grup: 'Lainnya', data: { butir: [{ teks: 'Produk', tautan: '#produk' }, { teks: 'Kontak', tautan: '#form' }] }, item: { butir: { teks: '', tautan: '' } } },
	kartu: { label: 'Kartu foto', ikon: 'GalleryVertical', grup: 'Isi', data: { src: '', label: '', judul: 'Judul kartu', teks: 'Jelaskan singkat isinya.', tombol: 'Lihat', aksi: { jenis: 'jangkar', nilai: 'form', pesan: '' }, rasio: '4/3', letak: 'bawah' } },
	ikon: { label: 'Ikon', ikon: 'Star', grup: 'Dasar', data: { ikon: 'bintang', bentuk: 'bulat', besar: 56 } },
	kutipan: { label: 'Kutipan', ikon: 'TextQuote', grup: 'Isi', data: { teks: 'Tulis kalimat yang ingin ditonjolkan.', sumber: '' }, gaya: { ukuran: 26 } },
	slider: { label: 'Slider foto', ikon: 'GalleryHorizontal', grup: 'Gerak', data: { gambar: [], tampil: 1, rasio: '16/9', otomatis: false }, item: { gambar: { src: '', alt: '' } } },
	ulasan: { label: 'Slider ulasan', ikon: 'MessagesSquare', grup: 'Gerak', data: { tampil: 3, otomatis: false, butir: [{ teks: 'Tempel ulasan asli dari pelangganmu di sini.', nama: 'Nama pelanggan', peran: '', foto: '', bintang: 5 }, { teks: 'Tempel ulasan asli dari pelangganmu di sini.', nama: 'Nama pelanggan', peran: '', foto: '', bintang: 5 }, { teks: 'Tempel ulasan asli dari pelangganmu di sini.', nama: 'Nama pelanggan', peran: '', foto: '', bintang: 5 }, { teks: 'Tempel ulasan asli dari pelangganmu di sini.', nama: 'Nama pelanggan', peran: '', foto: '', bintang: 5 }] }, item: { butir: { teks: '', nama: '', peran: '', foto: '', bintang: 5 } } },
	tab: { label: 'Tab', ikon: 'PanelTop', grup: 'Gerak', data: { butir: [{ judul: 'Tab pertama', teks: 'Isi tab pertama.', gambar: '' }, { judul: 'Tab kedua', teks: 'Isi tab kedua.', gambar: '' }] }, item: { butir: { judul: '', teks: '', gambar: '' } } },
	banding: { label: 'Sebelum–sesudah', ikon: 'SquareSplitHorizontal', grup: 'Gerak', data: { sebelum: '', sesudah: '', labelA: 'Sebelum', labelB: 'Sesudah', rasio: '4/3' } },
	berjalan: { label: 'Teks berjalan', ikon: 'MoveRight', grup: 'Gerak', data: { detik: 24, pemisah: 'bintang', butir: [{ teks: 'Tulis info penting' }, { teks: 'Tulis promo berjalan' }, { teks: 'Tulis jam buka' }] }, item: { butir: { teks: '' } } },
	logo: { label: 'Deret logo', ikon: 'Handshake', grup: 'Isi', data: { tinggi: 40, abu: true, jalan: false, gambar: [] }, item: { gambar: { src: '', alt: '' } } },
	tabel: { label: 'Tabel banding', ikon: 'Table', grup: 'Isi', data: { kepala: 'Yang dibandingkan | Kami | Lainnya', unggul: 2, butir: [{ teks: 'Tulis pembeda pertama | ya | tidak' }, { teks: 'Tulis pembeda kedua | ya | ya' }] }, item: { butir: { teks: '' } } },
	linimasa: { label: 'Linimasa', ikon: 'Milestone', grup: 'Isi', data: { butir: [{ waktu: '08.00', judul: 'Tahap pertama', teks: 'Jelaskan singkat.' }, { waktu: '09.00', judul: 'Tahap kedua', teks: 'Jelaskan singkat.' }] }, item: { butir: { waktu: '', judul: '', teks: '' } } },
	kemajuan: { label: 'Batang persen', ikon: 'ChartBar', grup: 'Isi', data: { butir: [{ teks: 'Tulis ukurannya', persen: 80 }] }, item: { butir: { teks: '', persen: 50 } } },
	daftarHarga: { label: 'Daftar harga', ikon: 'ReceiptText', grup: 'Jualan', data: { butir: [{ nama: 'Nama menu atau layanan', harga: 'Rp 25.000', ket: 'Keterangan singkat' }, { nama: 'Nama menu atau layanan', harga: 'Rp 30.000', ket: '' }] }, item: { butir: { nama: '', harga: '', ket: '' } } },
	kupon: { label: 'Kode kupon', ikon: 'TicketPercent', grup: 'Jualan', data: { kode: 'KODEPROMO', teks: 'Tulis potongan dan syaratnya', tombol: 'Salin kode' } },
	peta: { label: 'Peta lokasi', ikon: 'MapPin', grup: 'Lainnya', data: { alamat: '', tinggi: 320 } }
};

/** @param {any} v */
const salin = (v) => JSON.parse(JSON.stringify(v));

/** c = isinya masih contoh bawaan ('ai' = ditulis AI, belum dibaca pemilik); dihapus editor begitu isinya diubah. @param {string} jenis @param {any} [data] @param {any} [gaya] */
export function elemen(jenis, data = {}, gaya = {}) {
	const d = ELEMEN[jenis];
	return { id: idBaru(), jenis, c: true, data: { ...salin(d.data), ...salin(data) }, gaya: { ...salin(d.gaya || {}), ...salin(gaya) } };
}
/** @param {any[]} isi @param {number} [lebar] @param {any} [gaya] */
export const kolom = (isi = [], lebar = 12, gaya = {}) => ({ id: idBaru(), lebar, gaya: salin(gaya), isi });
/** @param {any[]} kol @param {any} [gaya] @param {any} [lain] nama, jangkar */
export const bagian = (kol, gaya = {}, lain = {}) => ({ id: idBaru(), nama: '', jangkar: '', ...lain, gaya: { lebar: 'sedang', padAtas: 80, padBawah: 80, jarak: 32, ...gaya }, kolom: kol });

export const TEMA_AWAL = { utama: '#1d4d40', aksen: '#c8743c', teks: '#1b1f1d', latar: '#ffffff', lembut: '#f4f5f2', font: 'Manrope', fontJudul: 'Manrope', sudut: 10 };

/** @param {any[]} [bag] @param {any} [tema] */
export const halaman = (bag = [], tema = {}) => ({
	versi: 2,
	tema: { ...TEMA_AWAL, ...tema },
	seo: { judul: '', deskripsi: '', gambar: '' },
	lacak: { meta: '', google: '', tiktok: '' },
	wa: { nomor: '', pesan: '', mengambang: false, kode: true },
	bagian: bag
});

/** Salin dengan id baru semua (untuk duplikat dan template). @param {any} simpul @returns {any} */
export function salinBaru(simpul) {
	const s = salin(simpul);
	const ganti = (/** @type {any} */ x) => {
		if (x && typeof x === 'object') {
			if (x.id) x.id = idBaru();
			for (const d of [x.bagian, x.kolom, x.isi]) if (Array.isArray(d)) d.forEach((y) => y?.isi || y?.jenis || y?.kolom ? ganti(y) : null);
		}
		return x;
	};
	return ganti(s);
}

// ── Halaman lama ────────────────────────────────────────────────────────────

/** @param {any} s */
function bagianLama(s) {
	const d = s?.data && typeof s.data === 'object' ? s.data : {};
	const T = (/** @type {unknown} */ v) => bersihkanHtml(String(v ?? '').replace(/</g, '&lt;'));
	const larik = (/** @type {any} */ v) => (Array.isArray(v) ? v : []);
	const kepala = (/** @type {any} */ judul, /** @type {any} */ sub = '') => [elemen('judul', { html: T(judul) }, { rata: 'center' }), ...(sub ? [elemen('teks', { html: T(sub) }, { rata: 'center' })] : [])];
	const tombol = (/** @type {any} */ teks) => elemen('tombol', { teks: String(teks || 'Hubungi kami'), ukuran: 'l' }, { rata: 'center', latar: warnaAman(d.ctaColor) });
	const kartu = { latar: '#ffffff', padX: 20, padY: 20, sudut: 14, garis: 1 };
	switch (s?.type) {
		case 'hero':
			return bagian([kolom([elemen('judul', { html: T(d.headline), tag: 'h1' }, { ukuran: 46, rata: 'center', tebal: 800 }), elemen('teks', { html: T(d.subheadline) }, { rata: 'center', ukuran: 18 }), tombol(d.ctaText)])],
				{ latar: warnaAman(d.bgColor) || '#1e293b', teks: warnaAman(d.textColor) || '#ffffff', gambar: gambarAman(d.bgImage), gelap: 60, lebar: 'sempit', padAtas: 110, padBawah: 110 });
		case 'about':
			return bagian([kolom([...(gambarAman(d.imageUrl) ? [elemen('gambar', { src: d.imageUrl, alt: String(d.title || '') })] : []), elemen('judul', { html: T(d.title) }), elemen('teks', { html: T(d.content) })])], { lebar: 'sempit' });
		case 'products':
			return bagian([kolom([...kepala(d.title, d.subtitle), elemen('produk', { kolom: angka(d.columns, 2, 4, 3), jumlah: 12 })])], { latar: 'lembut' }, { jangkar: 'produk' });
		case 'benefits': {
			const items = larik(d.items).map(String);
			return bagian([kolom([...kepala(d.title), elemen('daftar', { butir: items.map((t) => ({ teks: t.replace(/^[^\p{L}\p{N}]+/u, '') })) }, { rata: 'left' })])], { lebar: 'sempit' });
		}
		case 'testimonial': {
			const items = larik(d.items).slice(0, 3);
			return bagian([kolom(kepala(d.title)), ...items.map((t) => kolom([elemen('testimoni', { teks: String(t?.text || ''), nama: String(t?.name || ''), bintang: angka(t?.rating, 1, 5, 5) })], items.length === 1 ? 12 : items.length === 2 ? 6 : 4, kartu))], { latar: 'lembut' });
		}
		case 'cta':
			return bagian([kolom([elemen('judul', { html: T(d.headline) }, { rata: 'center' }), elemen('teks', { html: T(d.subtext) }, { rata: 'center' }), tombol(d.ctaText)])], { latar: warnaAman(d.bgColor) || 'lembut', lebar: 'sempit' });
		case 'contact_form':
			return bagian([kolom([...kepala(d.title, d.subtitle), elemen('formulir', {
				kolom: [{ label: 'Nama', jenis: 'nama', wajib: true, isian: '', pilihan: '' }, { label: 'Email', jenis: 'email', wajib: false, isian: '', pilihan: '' }, { label: 'Nomor WhatsApp', jenis: 'telepon', wajib: false, isian: '', pilihan: '' }, { label: 'Pesan', jenis: 'panjang', wajib: false, isian: '', pilihan: '' }]
			})])], { lebar: 'kecil' }, { jangkar: 'form' });
		case 'video':
			return bagian([kolom([...kepala(d.title, d.description), elemen('video', { url: String(d.videoUrl || '') })])]);
		case 'gallery':
			return bagian([kolom([...kepala(d.title), elemen('galeri', { gambar: larik(d.images).map((g) => ({ src: gambarAman(typeof g === 'string' ? g : g?.url || g?.src), alt: '' })) })])]);
		case 'faq':
			return bagian([kolom([...kepala(d.title), elemen('faq', { butir: larik(d.items).map((q) => ({ tanya: String(q?.question || ''), jawab: String(q?.answer || '') })) })])], { lebar: 'sempit' });
		case 'pricing': {
			const items = larik(d.items).slice(0, 4);
			return bagian([kolom(kepala(d.title)), ...items.map((p) => kolom([elemen('harga', { nama: String(p?.name || ''), harga: String(p?.price || ''), butir: larik(p?.features).map((t) => ({ teks: String(t) })) })], items.length > 2 ? Math.floor(12 / items.length) : 6))], { latar: 'lembut' });
		}
		default:
			return null;
	}
}

/** Dokumen apa pun yang tersimpan → versi 2 yang utuh. @param {any} isi */
export function keV2(isi) {
	let c = isi;
	if (typeof c === 'string') { try { c = JSON.parse(c); } catch { c = null; } }
	if (c?.versi === 2) return rapikan(c);
	const utama = warnaAman(c?.globalSettings?.primaryColor);
	const lama = Array.isArray(c?.sections) ? c.sections.map(bagianLama).filter(Boolean) : [];
	return rapikan(halaman(lama, /^#/.test(utama) ? { utama } : {}));
}

// ── Pembersihan sebelum disimpan / ditampilkan ──────────────────────────────

const GAYA = ['ukuran', 'tebal', 'spasi', 'huruf', 'padX', 'padY', 'marAtas', 'marBawah', 'sudut', 'garis', 'bayang', 'lebar', 'tinggi', 'jarak', 'geserX', 'geserY', 'putar', 'transparan', 'lapis', 'arah', 'cerah', 'kontras', 'jenuh', 'abu', 'hangat', 'kabur', 'fokusX', 'fokusY', 'gelap'];
/** Gaya yang boleh punya nilai sendiri di HP (kunci + "Hp") */
export const BISA_HP = ['ukuran', 'rata', 'padX', 'padY', 'marAtas', 'marBawah', 'lebar', 'tinggi', 'jarak', 'geserX', 'geserY', 'padAtas', 'padBawah'];
const GAYA_BAGIAN = ['padAtas', 'padBawah', 'padAtasHp', 'padBawahHp', 'jarak', 'jarakHp', 'tinggi', 'tinggiHp', 'arah', 'gelap', 'fokusX', 'fokusY', 'sudut', 'tepi', 'tinggiBentuk'];
const satu = (/** @type {any} */ v, /** @type {any[]} */ pilihan, /** @type {any} */ bawaan = '') => (pilihan.includes(v) ? v : bawaan);
const teks = (/** @type {unknown} */ v, maks = 3000) => (v == null || typeof v === 'object' ? '' : String(v).slice(0, maks));
const idAman = (/** @type {unknown} */ v) => (/^[\w-]{1,40}$/.test(String(v ?? '')) ? String(v) : idBaru());
const jangkarAman = (/** @type {unknown} */ v) => teks(v, 40).toLowerCase().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '');

/** @param {any} g */
function rapikanGaya(g) {
	/** @type {any} */
	const h = {};
	for (const k of [...GAYA, ...BISA_HP.map((x) => `${x}Hp`)]) if (g?.[k] !== '' && g?.[k] != null && Number.isFinite(Number(g[k]))) h[k] = angka(g[k], -900, 1600, 0);
	for (const k of ['warna', 'warna2', 'latar', 'latar2', 'warnaGaris']) if (warnaAman(g?.[k])) h[k] = warnaAman(g[k]);
	for (const k of ['rata', 'rataHp']) if (satu(g?.[k], ['left', 'center', 'right'])) h[k] = g[k];
	if (satu(g?.sembunyi, ['hp', 'desktop'])) h.sembunyi = g.sembunyi;
	if (satu(g?.bentuk, ['lingkar', 'gumpal', 'kubah', 'daun', 'miring'])) h.bentuk = g.bentuk;
	if (satu(g?.tegak, ['center', 'end', 'space-between'])) h.tegak = g.tegak;
	if (warnaAman(g?.gelapWarna)) h.gelapWarna = warnaAman(g.gelapWarna);
	if (satu(g?.gelapArah, ['bawah', 'kiri', 'kanan'])) h.gelapArah = g.gelapArah;
	if (FONT[g?.font]) h.font = g.font;
	if (gambarAman(g?.gambar)) h.gambar = gambarAman(g.gambar);
	for (const k of ['baris', 'besar']) if (g?.[k] === true) h[k] = true;
	return Object.assign(h, rapikanGerak(g));
}

/** Samakan bentuk nilai dengan contohnya; kunci yang tidak dikenal dibuang. @param {any} v @param {any} contoh @param {any} [item] @returns {any} */
function samakan(v, contoh, item) {
	if (Array.isArray(contoh)) return (Array.isArray(v) ? v : []).slice(0, 60).map((x) => samakan(x, item));
	if (contoh && typeof contoh === 'object') return Object.fromEntries(Object.keys(contoh).map((k) => [k, samakan(v?.[k] ?? contoh[k], contoh[k])]));
	if (typeof contoh === 'number') return angka(v, 0, 2000, contoh);
	if (typeof contoh === 'boolean') return v === true || v === 'true';
	return teks(v);
}

/** Alamat gambar dan tautan di elemen maupun di dalam daftarnya (menu, media sosial, tab, …). @param {any} o */
function saringTautan(o) {
	for (const [k, v] of Object.entries(o)) {
		if (Array.isArray(v)) v.forEach((x) => x && typeof x === 'object' && saringTautan(x));
		else if (['src', 'foto', 'sampul', 'gambar', 'sebelum', 'sesudah'].includes(k)) o[k] = gambarAman(v);
		else if (k === 'tautan' || k === 'url') o[k] = urlAman(v);
	}
}
/** @param {any} e */
function rapikanElemen(e) {
	const d = ELEMEN[e?.jenis];
	if (!d) return null;
	/** @type {any} */
	const data = {};
	for (const k of Object.keys(d.data)) data[k] = samakan(e.data?.[k] ?? d.data[k], d.data[k], d.item?.[k]);
	for (const k of d.html || []) data[k] = bersihkanHtml(e.data?.[k] ?? '');
	saringTautan(data);
	return { id: idAman(e.id), jenis: e.jenis, ...(e.c === true || e.c === 'ai' ? { c: e.c } : {}), data, gaya: rapikanGaya(e.gaya) };
}

const waktuAman = (/** @type {unknown} */ v) => (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(String(v ?? '')) ? String(v) : '');
/** Section berperan khusus: popup, bilah bawah, dan jadwal tayang. @param {any} b */
function khusus(b) {
	/** @type {any} */
	const h = {};
	if (satu(b?.peran, ['popup', 'bilah'])) h.peran = b.peran;
	if (h.peran === 'popup') h.popup = { pemicu: satu(b.popup?.pemicu, ['waktu', 'keluar', 'klik'], 'klik'), tunda: angka(b.popup?.tunda, 0, 120, 5) };
	for (const k of ['mulai', 'sampai']) if (waktuAman(b?.[k])) h[k] = waktuAman(b[k]);
	return h;
}
/** Section yang sedang di luar jadwalnya tidak ditampilkan ke pengunjung. Waktu diisi dalam WIB. @param {any} h @param {number} [kini] */
export function saringJadwal(h, kini = Date.now()) {
	const t = (/** @type {string} */ v) => new Date(`${v}:00+07:00`).getTime();
	return { ...h, bagian: h.bagian.filter((/** @type {any} */ b) => !(b.mulai && kini < t(b.mulai)) && !(b.sampai && kini >= t(b.sampai))) };
}

/** Bersihkan dokumen dari klien. Hasilnya selalu utuh dan aman ditampilkan. @param {any} h */
export function rapikan(h) {
	const t = h?.tema || {};
	/** @type {any} */
	const tema = { ...TEMA_AWAL, sudut: angka(t.sudut, 0, 40, TEMA_AWAL.sudut) };
	for (const k of ['utama', 'aksen', 'teks', 'latar', 'lembut']) if (/^#/.test(warnaAman(t[k]))) tema[k] = t[k];
	for (const k of ['font', 'fontJudul']) if (FONT[t[k]]) tema[k] = t[k];
	/** @type {Set<string>} */
	const dipakai = new Set();
	const unik = (/** @type {any} */ x) => { if (dipakai.has(x.id)) x.id = idBaru(); dipakai.add(x.id); return x; };
	return {
		versi: 2,
		tema,
		seo: { judul: teks(h?.seo?.judul, 120), deskripsi: teks(h?.seo?.deskripsi, 300), gambar: gambarAman(h?.seo?.gambar) },
		lacak: lacakAman(h?.lacak),
		wa: { nomor: nomorWa(h?.wa?.nomor), pesan: teks(h?.wa?.pesan, 500), mengambang: h?.wa?.mengambang === true, kode: h?.wa?.kode !== false },
		...(h?.gerak?.progres === true ? { gerak: { progres: true } } : {}),
		bagian: (Array.isArray(h?.bagian) ? h.bagian : []).slice(0, 60).map((/** @type {any} */ b) => {
			const g = b?.gaya || {};
			/** @type {any} */
			const gaya = { lebar: satu(g.lebar, ['kecil', 'sempit', 'sedang', 'lebar', 'penuh', 'tepi'], 'sedang') };
			for (const k of GAYA_BAGIAN) if (g[k] !== '' && g[k] != null && Number.isFinite(Number(g[k]))) gaya[k] = angka(g[k], 0, 1200, 0);
			for (const k of ['latar', 'latar2', 'teks', 'gelapWarna']) if (warnaAman(g[k])) gaya[k] = warnaAman(g[k]);
			for (const k of ['gambar', 'video']) if (gambarAman(g[k])) gaya[k] = gambarAman(g[k]);
			if (satu(g.gelapArah, ['bawah', 'kiri', 'kanan'])) gaya.gelapArah = g.gelapArah;
			for (const k of ['bentukAtas', 'bentukBawah']) if (Object.hasOwn(PEMBATAS, g[k] ?? '')) gaya[k] = g[k];
			if (satu(g.pola, ['titik', 'kisi', 'garis'])) gaya.pola = g.pola;
			if (satu(g.tegak, ['start', 'center', 'end', 'stretch'])) gaya.tegak = g.tegak;
			if (satu(g.sembunyi, ['hp', 'desktop'])) gaya.sembunyi = g.sembunyi;
			for (const k of ['balikHp', 'duaHp', 'lengket', 'layar']) if (g[k] === true) gaya[k] = true;
			Object.assign(gaya, rapikanGerak(g, true));
			return unik({
				id: idAman(b?.id), nama: teks(b?.nama, 60), jangkar: jangkarAman(b?.jangkar), gaya, ...khusus(b),
				kolom: (Array.isArray(b?.kolom) && b.kolom.length ? b.kolom : [kolom()]).slice(0, 12).map((/** @type {any} */ k) =>
					unik({ id: idAman(k?.id), lebar: Math.round(angka(k?.lebar, 1, 12, 12)), ...(k?.lebarHp ? { lebarHp: Math.round(angka(k.lebarHp, 1, 12, 12)) } : {}), gaya: rapikanGaya(k?.gaya), isi: (Array.isArray(k?.isi) ? k.isi : []).slice(0, 60).map(rapikanElemen).filter(Boolean).map(unik) })
				)
			});
		})
	};
}

/** Semua elemen dalam halaman. @param {any} h @returns {any[]} */
export const semuaElemen = (h) => (h?.bagian || []).flatMap((/** @type {any} */ b) => b.kolom.flatMap((/** @type {any} */ k) => k.isi));
