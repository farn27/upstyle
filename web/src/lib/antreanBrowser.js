/** Antrean penjualan offline untuk kasir di browser (IndexedDB lewat Dexie). Padanan antrean.rs di aplikasi desktop. */
import { Dexie } from 'dexie';

const db = new Dexie('bizgrow-kasir');
// `dibuang`: transaksi yang dibatalkan kasir tetap disimpan, bukan dihapus (sama seperti folder `dibuang` di desktop)
db.version(1).stores({ antrean: 'nomor, slug', dibuang: 'nomor' });

/** @typedef {import('./desktopKasir.js').Transaksi} Transaksi */

/** @returns {Promise<Transaksi[]>} urut dari yang paling lama */
export const daftar = () => db.table('antrean').orderBy('nomor').toArray();

/** @param {Transaksi} t */
export async function simpan(t) {
	await db.table('antrean').put({ ...t, galat: null });
	// Minta browser tidak membuang data ini saat memori HP penuh. Ditolak pun transaksi tetap tersimpan.
	navigator.storage?.persist?.().catch(() => {});
}

/** @param {string} nomor @param {boolean} buang dibatalkan kasir, bukan terkirim */
export const selesai = (nomor, buang) =>
	db.transaction('rw', db.table('antrean'), db.table('dibuang'), async () => {
		const t = await db.table('antrean').get(nomor);
		if (t && buang) await db.table('dibuang').put({ ...t, dibuangPada: Date.now() });
		await db.table('antrean').delete(nomor);
	});

/** @param {string} nomor @param {string} galat */
export const tandai = (nomor, galat) => db.table('antrean').update(nomor, { galat });
