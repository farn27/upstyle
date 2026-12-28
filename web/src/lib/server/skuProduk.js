/** SKU cukup unik per unit usaha. Selama index lama masih terpasang, database menolak SKU yang dipakai akun lain. */
export const PESAN_SKU = 'SKU sudah dipakai produk lain. Ganti SKU-nya.';

/** Galat duplikat pada index SKU (bukan slug atau kolom lain). @param {unknown} err */
export function skuBentrok(err) {
	const e = /** @type {any} */ (err);
	return /Duplicate entry[\s\S]*for key '[^']*sku[^']*'/i.test(`${e?.message || ''} ${e?.cause?.message || ''}`);
}
