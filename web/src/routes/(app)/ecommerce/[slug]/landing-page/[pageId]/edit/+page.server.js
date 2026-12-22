import { error } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { unitBisnis } from '$lib/server/schema';
import { eq, and } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { LandingError, alamatToko, dokEditor, halamanMilik, infoIsi, produkUnit } from '$lib/server/landingPage';

export const load = async ({ params, cookies, url }) => {
    const userId = await getCurrentUserId(cookies, undefined);
    if (!userId) throw error(401, 'Silakan login ulang');
    const unit = await db.query.unitBisnis.findFirst({
        where: and(eq(unitBisnis.slug, params.slug), eq(unitBisnis.userId, userId)),
        columns: { id: true, slug: true, namaUnit: true }
    });
    if (!unit) throw error(404, 'Unit tidak ditemukan');
    try {
        const baris = await halamanMilik(db, unit.id, params.pageId);
        const [produk, toko] = await Promise.all([produkUnit(db, unit.id), alamatToko(db, unit.id)]);
        return { unit, asal: url.origin, produk, toko, dok: dokEditor(baris), halaman: { id: baris.id, title: baris.title, pageSlug: baris.pageSlug, isActive: Boolean(baris.isActive), ...infoIsi(baris) } };
    } catch (e) {
        if (e instanceof LandingError) throw error(e.status, e.message);
        throw e;
    }
};
