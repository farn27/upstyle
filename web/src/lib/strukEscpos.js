/**
 * Data struk → perintah printer thermal, untuk cetak langsung dari browser.
 * Susunannya mengikuti aplikasi desktop (desktop/src-tauri/src/struk.rs) supaya hasil cetaknya sama.
 */

/** @typedef {ReturnType<typeof import('./desktopKasir.js').dataStruk>} Struk */
/** @typedef {{ lebar: number, potong?: boolean, laci?: boolean }} OpsiCetak */

/** Huruf per baris (font standar printer). @param {number} lebarMm */
export const kolom = (lebarMm) => (Number(lebarMm) >= 80 ? 48 : 32);

/** Teks yang aman dicetak: tanpa karakter kendali (perintah printer) dan emoji. @param {unknown} teks */
export const bersih = (teks) =>
	String(teks ?? '')
		.normalize('NFKD')
		.replace(/[–—−]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[•·]/g, '-').replace(/×/g, 'x').replace(/⁄/g, '/')
		.replace(/\s+/g, ' ')
		.replace(/[^ -~]/g, '')
		.replace(/ {2,}/g, ' ')
		.trim();

/** @param {unknown} n */
export const angka = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+$)/g, '.');
/** @param {number} q */
const jumlah = (q) => (Number.isInteger(q) ? angka(q) : String(q).replace('.', ','));

/** Bungkus per kata; kata yang lebih panjang dari kertas dipotong. @param {string} teks @param {number} lebar */
export function bungkus(teks, lebar) {
	/** @type {string[]} */
	const hasil = [];
	let kini = '';
	for (let kata of teks.split(' ').filter(Boolean)) {
		if (kini && kini.length + 1 + kata.length <= lebar) {
			kini += ' ' + kata;
			continue;
		}
		if (kini) hasil.push(kini);
		for (; kata.length > lebar; kata = kata.slice(lebar)) hasil.push(kata.slice(0, lebar));
		kini = kata;
	}
	if (kini) hasil.push(kini);
	return hasil;
}

/** "kiri        kanan", kanan selalu rata kanan. @param {string} kiri @param {string} kanan @param {number} lebar */
export function duaKolom(kiri, kanan, lebar) {
	kanan = kanan.slice(0, lebar);
	const baris = bungkus(kiri, lebar);
	const akhir = baris.pop() ?? '';
	if (akhir.length + 1 + kanan.length <= lebar) return [...baris, akhir + kanan.padStart(lebar - akhir.length)];
	return [...baris, akhir, kanan.padStart(lebar)];
}

/** Diunduh hanya saat printer dipakai. */
export const muatPenyusun = () => import('@point-of-sale/receipt-printer-encoder').then((m) => m.default);

/** @param {any} e penyusun @param {boolean | undefined} potong */
function akhiri(e, potong) {
	e.newline(3);
	if (potong) e.cut('partial');
	return /** @type {Uint8Array} */ (e.encode());
}

/** @param {Struk} s @param {OpsiCetak} opsi @returns {Promise<Uint8Array>} */
export async function susunStruk(s, { lebar, potong, laci }) {
	const Penyusun = await muatPenyusun();
	const k = kolom(lebar);
	const e = new Penyusun({ language: 'esc-pos', columns: k, feedBeforeCut: 0 }).initialize();
	const baris = (/** @type {string[]} */ isi) => isi.forEach((b) => e.line(b));
	const pasang = (/** @type {string} */ a, /** @type {string} */ b) => baris(duaKolom(a, b, k));
	const garis = () => e.line('-'.repeat(k));

	if (laci) e.pulse(); // dibuka lebih dulu supaya kasir tidak menunggu kertas

	e.align('center').bold(true).size(2, 2);
	baris(bungkus(bersih(s.usaha), k / 2));
	e.size(1, 1).bold(false);
	baris(bungkus(bersih(s.waktu), k));
	baris(bungkus(bersih(s.nomor), k));
	e.align('left');
	garis();

	const info = s.info.map((i) => [bersih(i.label), bersih(i.nilai)]).filter((i) => i[1]);
	info.forEach(([a, b]) => pasang(a, b));
	if (info.length) garis();

	for (const i of s.items) {
		baris(bungkus(bersih(i.nama), k));
		pasang(`  ${jumlah(i.qty)} x ${angka(i.harga)}`, angka(i.qty * i.harga));
		if (bersih(i.catatan)) baris(bungkus(bersih(i.catatan), k - 4).map((b) => `  * ${b}`));
	}
	garis();

	s.rincian.forEach((r) => pasang(bersih(r.label), angka(r.nilai)));
	e.bold(true).height(2); // tinggi dua kali, lebar tetap → kolom tidak bergeser
	pasang('TOTAL', `Rp${angka(s.total)}`);
	e.height(1).bold(false);
	s.bayar.forEach((/** @type {any} */ b) => pasang(bersih(b.label), angka(b.nilai)));
	if (s.kembali > 0) pasang('Kembali', angka(s.kembali));

	if (bersih(s.kaki)) {
		garis();
		e.align('center');
		baris(bungkus(bersih(s.kaki), k));
		e.align('left');
	}
	return akhiri(e, potong);
}

/** Hanya membuka laci kas. */
export async function susunBukaLaci() {
	const Penyusun = await muatPenyusun();
	return /** @type {Uint8Array} */ (new Penyusun({ language: 'esc-pos', columns: 32 }).initialize().pulse().encode());
}

/**
 * Label barcode di printer struk (kertas gulungan biasa, dipotong sendiri).
 * @param {{ nama: string, harga: number, kode: string, jenis: string, usaha?: string }[]} label
 * @param {{ lebar: number, potong?: boolean, tampilHarga?: boolean }} opsi
 */
export async function susunLabel(label, { lebar, potong, tampilHarga = true }) {
	const Penyusun = await muatPenyusun();
	const k = kolom(lebar);
	const e = new Penyusun({ language: 'esc-pos', columns: k, feedBeforeCut: 0 }).initialize().align('center');
	for (const l of label) {
		if (l.usaha) bungkus(bersih(l.usaha), k).slice(0, 1).forEach((b) => e.line(b));
		e.bold(true);
		bungkus(bersih(l.nama), k).slice(0, 2).forEach((b) => e.line(b));
		e.bold(false);
		e.barcode(l.kode, /** @type {any} */ (l.jenis.toLowerCase()), { height: 60, width: 2, text: true });
		if (tampilHarga) e.bold(true).line(`Rp${angka(l.harga)}`).bold(false);
		e.line('-'.repeat(k));
	}
	return akhiri(e, potong);
}
