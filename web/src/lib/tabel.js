/** Aturan urut dan cari untuk DaftarPintar.svelte. Dipisah supaya bisa diuji tanpa browser. */

/** @param {any} baris @param {string | ((b: any) => any)} jalur "contact.nama" atau fungsi */
export function ambilNilai(baris, jalur) {
	if (typeof jalur === 'function') return jalur(baris);
	return jalur.split('.').reduce((o, k) => o?.[k], baris);
}

const ANGKA = /^-?\d+(\.\d+)?$/;
/** Nilai dari database: uang berupa teks "14000.00", tanggal berupa Date atau teks ISO. @param {any} v */
function sederhanakan(v) {
	if (v === null || v === undefined || v === '') return null;
	if (v instanceof Date) return v.getTime();
	if (typeof v === 'boolean') return v ? 1 : 0;
	if (typeof v === 'string' && ANGKA.test(v.trim())) return Number(v);
	return v;
}

const bahasa = new Intl.Collator('id-ID', { numeric: true, sensitivity: 'base' });

/** Kosong selalu dianggap paling kecil. @param {any} a @param {any} b */
export function bandingkan(a, b) {
	const x = sederhanakan(a), y = sederhanakan(b);
	if (x === null || y === null) return x === y ? 0 : x === null ? -1 : 1;
	if (typeof x === 'number' && typeof y === 'number') return x - y;
	return bahasa.compare(String(x), String(y));
}

/** Semua kata yang diketik harus ada, urutannya bebas. @param {any} baris @param {string} cari @param {(string | ((b: any) => any))[]} jalur */
export function cocok(baris, cari, jalur) {
	const kata = cari.toLowerCase().split(/\s+/).filter(Boolean);
	if (!kata.length) return true;
	const isi = jalur.map((j) => String(ambilNilai(baris, j) ?? '')).join(' ').toLowerCase();
	return kata.every((k) => isi.includes(k));
}
