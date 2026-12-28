/** Label barcode produk: jenis kode, ukuran kertas, dan gambar label (SVG vektor, tajam di printer apa pun). */

/**
 * Ukuran dalam milimeter. `kolom`/`baris` = jumlah label per halaman.
 * @type {{ id: string, nama: string, lebar: number, tinggi: number, kolom: number, baris: number, halaman: [number, number], tepi: [number, number], jarak: [number, number] }[]}
 */
export const UKURAN_LABEL = [
	{ id: '33x15x3', nama: '33 × 15 mm, 3 kolom', lebar: 33, tinggi: 15, kolom: 3, baris: 1, halaman: [105, 17], tepi: [1.5, 1], jarak: [1.5, 0] },
	{ id: '40x30', nama: '40 × 30 mm', lebar: 40, tinggi: 30, kolom: 1, baris: 1, halaman: [40, 30], tepi: [0, 0], jarak: [0, 0] },
	{ id: '50x30', nama: '50 × 30 mm', lebar: 50, tinggi: 30, kolom: 1, baris: 1, halaman: [50, 30], tepi: [0, 0], jarak: [0, 0] },
	{ id: '58x40', nama: '58 × 40 mm', lebar: 58, tinggi: 40, kolom: 1, baris: 1, halaman: [58, 40], tepi: [0, 0], jarak: [0, 0] },
	{ id: 'a4x24', nama: 'Kertas A4, 24 label (70 × 37 mm)', lebar: 70, tinggi: 37, kolom: 3, baris: 8, halaman: [210, 297], tepi: [0, 0.5], jarak: [0, 0] },
	{ id: 'a4x65', nama: 'Kertas A4, 65 label (38 × 21 mm)', lebar: 38.1, tinggi: 21.2, kolom: 5, baris: 13, halaman: [210, 297], tepi: [4.7, 10.7], jarak: [2.5, 0] }
];

/** Batas sekali cetak, supaya browser di HP tidak macet. */
export const MAKS_LABEL = 1000;

/** Digit cek EAN/UPC. @param {string} angka tanpa digit cek */
export function digitCek(angka) {
	let jumlah = 0;
	[...angka].reverse().forEach((d, i) => (jumlah += Number(d) * (i % 2 ? 1 : 3)));
	return (10 - (jumlah % 10)) % 10;
}

/** Kode internal toko: EAN-13 berawalan 2 (jatah pemakaian di dalam toko, tidak bentrok dengan barcode pabrik). */
export function kodeInternalBaru() {
	const acak = crypto.getRandomValues(new Uint8Array(11));
	const isi = '2' + [...acak].map((b) => b % 10).join('');
	return isi + digitCek(isi);
}

/**
 * Jenis barcode yang hasil pindainya persis sama dengan kode tersimpan. Kode 12 angka sengaja memakai CODE128:
 * banyak pemindai membaca UPC-A sebagai 13 angka (diberi nol di depan), jadi produknya tidak ketemu di kasir.
 * @param {string} kode @returns {'EAN13' | 'EAN8' | 'CODE128' | null} null = tidak bisa dijadikan barcode
 */
export function jenisKode(kode) {
	if (/^\d{13}$/.test(kode) && digitCek(kode.slice(0, 12)) === Number(kode[12])) return 'EAN13';
	if (/^\d{8}$/.test(kode) && digitCek(kode.slice(0, 7)) === Number(kode[7])) return 'EAN8';
	return /^[ -~]{1,40}$/.test(kode) ? 'CODE128' : null;
}

/** Kode yang dipakai label: barcode, lalu SKU. Kasir mengenali keduanya. @param {{ barcode?: string | null, sku?: string | null }} p */
export const kodeProduk = (p) => String(p.barcode || '').trim() || String(p.sku || '').trim();

/** Satu titik printer label umum (203 dpi) = 0,125 mm. Garis dibulatkan ke titik supaya lebarnya rata. */
const TITIK = 0.125;
/** Di bawah ini garisnya terlalu tipis untuk dipindai dengan andal. */
const GARIS_AMAN = 0.19;

/**
 * @param {any} JsBarcode @param {string} kode @param {number} lebarMm ruang untuk barcode
 * @returns {{ pola: string, garis: number, kecil: boolean } | null}
 */
export function polaBarcode(JsBarcode, kode, lebarMm) {
	const format = jenisKode(kode);
	if (!format) return null;
	/** @type {any} */
	const o = {};
	JsBarcode(o, kode, { format, flat: true });
	const pola = o.encodings.map((/** @type {any} */ e) => e.data).join('');
	const tenang = format === 'CODE128' ? 20 : format === 'EAN13' ? 18 : 14; // ruang kosong wajib di kiri-kanan
	const muat = lebarMm / (pola.length + tenang);
	const garis = muat >= TITIK ? Math.min(3, Math.floor(muat / TITIK + 1e-9)) * TITIK : muat;
	return { pola, garis, kecil: garis < GARIS_AMAN };
}

/** @param {unknown} s */
export const aman = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (/** @type {number} */ x) => +x.toFixed(3);
const rupiah = (/** @type {number} */ x) => 'Rp' + Math.round(Number(x) || 0).toLocaleString('id-ID');

/** Potong teks menjadi beberapa baris yang muat. @param {string} teks @param {number} maks @param {number} baris */
function potongBaris(teks, maks, baris) {
	/** @type {string[]} */
	const hasil = [];
	for (const kata of teks.replace(/\s+/g, ' ').trim().split(' ')) {
		const akhir = hasil.at(-1);
		if (akhir !== undefined && (akhir + ' ' + kata).length <= maks) hasil[hasil.length - 1] += ' ' + kata;
		else hasil.push(kata);
	}
	const muat = hasil.slice(0, baris).map((b) => (b.length > maks ? b.slice(0, maks - 1) + '…' : b));
	if (hasil.length > baris && !muat[baris - 1].endsWith('…')) muat[baris - 1] = muat[baris - 1].slice(0, maks - 1) + '…';
	return muat;
}

/**
 * Satu label sebagai SVG (satuan milimeter).
 * @param {any} JsBarcode @param {{ nama: string, harga: number, kode: string }} p @param {{ lebar: number, tinggi: number }} u
 * @param {{ usaha?: string, tampilHarga?: boolean }} opsi
 */
export function svgLabel(JsBarcode, p, u, { usaha = '', tampilHarga = true } = {}) {
	const { lebar: L, tinggi: T } = u;
	const tepi = Math.min(2, T * 0.07);
	const b = polaBarcode(JsBarcode, p.kode, L - 1);
	const huruf = Math.max(1.9, Math.min(3.4, T * 0.105)); // tinggi huruf nama
	const kecil = huruf * 0.82;
	/** @type {string[]} */
	const isi = [];
	let y = tepi;
	const tulis = (/** @type {string} */ s, /** @type {number} */ ukuran, tebal = 400, x = L / 2, jangkar = 'middle') =>
		isi.push(`<text x="${n(x)}" y="${n(y)}" font-size="${n(ukuran)}" font-weight="${tebal}" text-anchor="${jangkar}">${aman(s)}</text>`);
	const lebarMuat = (/** @type {number} */ ukuran) => Math.max(6, Math.floor((L - 2 * tepi) / (ukuran * 0.56)));

	if (usaha && T >= 20) {
		y += kecil * 0.85;
		tulis(potongBaris(usaha, lebarMuat(kecil), 1)[0], kecil);
		y += kecil * 0.35;
	}
	for (const baris of potongBaris(p.nama, lebarMuat(huruf), T >= 28 ? 2 : 1)) {
		y += huruf * 0.85;
		tulis(baris, huruf, 700);
		y += huruf * 0.3;
	}
	const atasKode = y + T * 0.02;
	const ukuranHarga = tampilHarga ? huruf * (T >= 20 ? 1.35 : 1) : 0;
	const bawah = T - tepi - (tampilHarga ? ukuranHarga * 1.05 : 0) - kecil * 1.1;
	if (b) {
		const lebarKode = b.pola.length * b.garis;
		let x = (L - lebarKode) / 2;
		let jalur = '';
		for (const m of b.pola.matchAll(/1+|0+/g)) {
			const w = m[0].length * b.garis;
			if (m[0][0] === '1') jalur += `M${n(x)} ${n(atasKode)}h${n(w)}v${n(bawah - atasKode)}h${n(-w)}z`;
			x += w;
		}
		isi.push(`<path d="${jalur}" shape-rendering="crispEdges"/>`);
	}
	y = bawah + kecil * 0.95;
	tulis(p.kode.length > lebarMuat(kecil) ? p.kode.slice(0, lebarMuat(kecil) - 1) + '…' : p.kode, kecil);
	if (tampilHarga) {
		y = T - tepi - ukuranHarga * 0.12;
		tulis(rupiah(p.harga), ukuranHarga, 700);
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${T}" width="${L}mm" height="${T}mm" font-family="Arial, Helvetica, sans-serif" fill="#000">${isi.join('')}</svg>`;
}

/**
 * Semua label, dibagi per halaman kertas. `mulai` = lewati label pertama yang sudah terpakai di lembar A4.
 * @param {string[]} label SVG @param {typeof UKURAN_LABEL[number]} u @param {number} [mulai]
 */
export function halamanLabel(label, u, mulai = 0) {
	const per = u.kolom * u.baris;
	const semua = [...Array(Math.min(Math.max(0, mulai), per - 1)).fill(''), ...label];
	let html = '';
	for (let i = 0; i < semua.length; i += per) {
		const isi = semua.slice(i, i + per).map((s, j) => {
			const x = u.tepi[0] + (j % u.kolom) * (u.lebar + u.jarak[0]);
			const y = u.tepi[1] + Math.floor(j / u.kolom) * (u.tinggi + u.jarak[1]);
			return s && `<div style="position:absolute;left:${n(x)}mm;top:${n(y)}mm;width:${u.lebar}mm;height:${u.tinggi}mm;line-height:0">${s}</div>`;
		});
		html += `<section style="position:relative;width:${u.halaman[0]}mm;height:${u.halaman[1]}mm;overflow:hidden;break-inside:avoid;${i + per < semua.length ? 'break-after:page;' : ''}background:#fff">${isi.join('')}</section>`;
	}
	return html;
}

/** Cetak lewat jendela cetak browser: hanya labelnya yang tercetak, ukuran kertas ikut ukuran label. @param {string} html @param {[number, number]} halaman */
export function cetakLembar(html, [lebar, tinggi]) {
	const lembar = document.createElement('div');
	lembar.id = 'lembar-label';
	lembar.innerHTML = html;
	const gaya = document.createElement('style');
	gaya.textContent = `#lembar-label{display:none}@media print{@page{size:${lebar}mm ${tinggi}mm;margin:0}html,body{margin:0!important;padding:0!important;background:#fff!important}body>:not(#lembar-label){display:none!important}#lembar-label{display:block}}`;
	document.head.append(gaya);
	document.body.append(lembar);
	const beres = () => { lembar.remove(); gaya.remove(); window.removeEventListener('afterprint', beres); };
	window.addEventListener('afterprint', beres);
	window.print();
}
