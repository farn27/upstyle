/** Isi beranda: daftar unit untuk dipilih sebelum masuk ke dasbor unit. Angka keuangan ada di dasbor unit, bukan di sini. */
import { db } from '$lib/server/drizzle';
import { desc, eq } from 'drizzle-orm';
import { unitBisnis } from '$lib/server/schema';
import { urutkanUnit } from '$lib/kategoriUnit';

/** @param {number} userId */
export async function unitBeranda(userId) {
	return urutkanUnit(
		await db
			.select({ id: unitBisnis.id, nama: unitBisnis.namaUnit, slug: unitBisnis.slug, kategori: unitBisnis.kategori, alamat: unitBisnis.alamat, cabangDari: unitBisnis.cabangDari })
			.from(unitBisnis)
			.where(eq(unitBisnis.userId, userId))
			.orderBy(desc(unitBisnis.id))
	);
}
