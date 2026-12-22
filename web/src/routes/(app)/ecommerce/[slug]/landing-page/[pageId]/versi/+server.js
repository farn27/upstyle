import { json } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { unitBisnis } from '$lib/server/schema';
import { and, eq } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { log } from '$lib/server/logger';
import { LandingError, daftarVersi, isiVersi } from '$lib/server/landingPage';

/** @param {(ctx: { unitId: number, params: any, url: URL, request: Request }) => Promise<any>} kerja */
const jalan = (kerja) => async (/** @type {any} */ { params, request, cookies, url }) => {
	try {
		const userId = await getCurrentUserId(cookies, undefined);
		if (!userId) throw new LandingError('Sesi berakhir. Login ulang di tab lain.', 401);
		const [unit] = await db.select({ id: unitBisnis.id }).from(unitBisnis).where(and(eq(unitBisnis.slug, params.slug), eq(unitBisnis.userId, userId))).limit(1);
		if (!unit) throw new LandingError('Unit tidak ditemukan', 404);
		return json({ success: true, data: await kerja({ unitId: unit.id, params, url, request }) });
	} catch (err) {
		if (err instanceof LandingError) return json({ success: false, pesan: err.message }, { status: err.status });
		log.api.error({ err }, '[Landing] Riwayat versi gagal');
		return json({ success: false, pesan: 'Belum berhasil. Coba lagi sebentar.' }, { status: 500 });
	}
};
/** Tanpa ?id = daftar versi; dengan ?id = isi versi itu. */
export const GET = jalan(({ unitId, params, url }) => { const v = url.searchParams.get('id'); return v ? isiVersi(db, unitId, params.pageId, v) : daftarVersi(db, unitId, params.pageId); });
