import { json } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { unitBisnis } from '$lib/server/schema';
import { and, eq } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { log } from '$lib/server/logger';
import { BATAS_ISI, LandingError, blokUnit, hapusBlok, simpanBlok } from '$lib/server/landingPage';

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
		log.api.error({ err }, '[Landing] Blok simpanan gagal');
		return json({ success: false, pesan: 'Belum berhasil. Coba lagi sebentar.' }, { status: 500 });
	}
};
/** @param {Request} r */
async function isi(r) {
	const t = await r.text();
	if (t.length > BATAS_ISI) throw new LandingError('Isinya terlalu besar', 413);
	try { return JSON.parse(t) || {}; } catch { throw new LandingError('Permintaan tidak dikenal'); }
}

/** Blok simpanan milik unit, bisa dipakai di semua halamannya. */
export const GET = jalan(({ unitId }) => blokUnit(unitId));
export const POST = jalan(async ({ unitId, request }) => { const b = await isi(request); return simpanBlok(unitId, b.nama, b.isi); });
export const DELETE = jalan(async ({ unitId, request }) => { await hapusBlok(unitId, (await isi(request)).id); return null; });
