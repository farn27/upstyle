/**
 * Pengganti confirm() dan prompt(). Tampilannya di components/ui/DialogTanya.svelte, dipasang sekali di layout utama.
 *
 *   if (!(await tanya('Hapus produk ini?', { bahaya: true }))) return;
 *   const nama = await tanyaTeks('Nama produk');   // null bila dibatalkan
 *
 * Aman dipakai di use:enhance: `async ({ cancel }) => { if (!(await tanya('…'))) cancel(); }`
 */

/**
 * @typedef {{ pesan: string, judul?: string, ya?: string, batal?: string, bahaya?: boolean, isian?: boolean, nilai?: string }} Pertanyaan
 */

/** @type {{ kini: (Pertanyaan & { nomor: number }) | null }} */
export const dialogTanya = $state({ kini: null });

/** @type {Array<{ q: Pertanyaan & { nomor: number }, selesai: (jawab: any) => void }>} */
const antre = [];
let nomor = 0;

/** @param {Pertanyaan} q @returns {Promise<any>} */
function ajukan(q) {
	return new Promise((selesai) => {
		antre.push({ q: { ...q, nomor: ++nomor }, selesai });
		if (antre.length === 1) dialogTanya.kini = antre[0].q;
	});
}

/** @param {any} jawab */
export function jawabTanya(jawab) {
	antre.shift()?.selesai(jawab);
	dialogTanya.kini = antre[0]?.q ?? null;
}

const AKSI_BAHAYA = /^(hapus|batalkan|kosongkan|buang)\b/i;

/** @param {string} pesan @param {Omit<Pertanyaan, 'pesan' | 'isian'>} [opsi] @returns {Promise<boolean>} */
export function tanya(pesan, opsi = {}) {
	const kata = AKSI_BAHAYA.exec(pesan)?.[1];
	return ajukan({
		bahaya: Boolean(kata),
		ya: kata ? `Ya, ${kata.toLowerCase()}` : 'Ya, lanjut',
		// "Batal" membingungkan kalau tindakannya sendiri membatalkan sesuatu
		batal: kata?.toLowerCase() === 'batalkan' ? 'Kembali' : 'Batal',
		...opsi,
		pesan
	}).then(Boolean);
}

/** @param {string} pesan @param {Omit<Pertanyaan, 'pesan' | 'isian'>} [opsi] @returns {Promise<string | null>} */
export function tanyaTeks(pesan, opsi = {}) {
	return ajukan({ ya: 'Lanjut', batal: 'Batal', ...opsi, pesan, isian: true }).then((j) => (typeof j === 'string' ? j : null));
}
