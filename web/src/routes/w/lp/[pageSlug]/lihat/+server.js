import { db } from '$lib/server/drizzle';
import { landingPages } from '$lib/server/schema';
import { and, eq } from 'drizzle-orm';
import { catatKunjungan } from '$lib/server/landingPage';
import { checkRateLimit, getClientIP } from '$lib/server/rateLimit';

/** Hitung kunjungan (dikirim sekali per sesi browser; halamannya sendiri disimpan CDN sehingga tidak bisa dihitung di server). */
export async function POST({ params, request }) {
	const batas = await checkRateLimit({ key: getClientIP(request), prefix: 'rl:lplihat', limit: 60, windowSec: 600 });
	if (batas.allowed) {
		const [p] = await db.select({ id: landingPages.id }).from(landingPages).where(and(eq(landingPages.pageSlug, params.pageSlug), eq(landingPages.isActive, true))).limit(1);
		if (p) await catatKunjungan(p.id);
	}
	return new Response(null, { status: 204 });
}
