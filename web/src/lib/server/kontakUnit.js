import { and, eq } from 'drizzle-orm';
import { crmContacts } from '$lib/server/schema';

/**
 * ID kontak dari formulir hanya boleh kontak unit itu sendiri; tanpa cek ini nama pelanggan unit lain ikut terbaca.
 * @param {any} db
 * @param {number} unitId
 * @param {number | null} kontakId null = tanpa kontak (boleh)
 */
export async function kontakMilikUnit(db, unitId, kontakId) {
	if (kontakId === null) return true;
	if (!Number.isInteger(kontakId) || kontakId <= 0) return false;
	const [k] = await db.select({ id: crmContacts.id }).from(crmContacts)
		.where(and(eq(crmContacts.id, kontakId), eq(crmContacts.unitId, unitId))).limit(1);
	return Boolean(k);
}
