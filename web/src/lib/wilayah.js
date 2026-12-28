/** Penulisan alamat dari pilihan wilayah (PilihWilayah.svelte). */

/** Nama resmi di Kepmendagri terlalu panjang untuk alamat sehari-hari. @param {string} n */
export const namaProvinsi = (n) => n.replace(/^Daerah Khusus Ibukota /, 'DKI ').replace(/^Daerah Istimewa /, 'DI ');

/**
 * Jalan yang sudah diketik dipertahankan. Wilayah yang pernah ditambahkan sebelumnya diganti, bukan ditumpuk.
 * @param {string} lama @param {{ desa?: string, kec?: string, kab?: string, provinsi?: string }} w
 */
export function gabungAlamat(lama, { desa, kec, kab, provinsi }) {
	const jalan = lama.replace(/(^|,\s*)(Kel\/Desa .+?, (?=Kec\. ))?(Kec\. [^,]+, )?(Kabupaten|Kota) [^,]+, [^,]+$/, '').trim().replace(/,$/, '');
	return [jalan, desa && `Kel/Desa ${desa}`, kec && `Kec. ${kec}`, kab, provinsi].filter(Boolean).join(', ');
}
