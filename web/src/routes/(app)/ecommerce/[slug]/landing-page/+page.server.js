import { error, fail, redirect } from '@sveltejs/kit';
import { pesanAman } from '$lib/server/pesanAman';
import { db } from '$lib/server/drizzle';
import { unitBisnis, landingPages } from '$lib/server/schema';
import { eq, and, desc } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { LandingError, alamatToko, buatHalaman, dokEditor, gandakanHalaman, hapusHalaman, infoIsi, simpanHalaman, statistikHalaman } from '$lib/server/landingPage';

/** @param {import('@sveltejs/kit').Cookies} cookies @param {string} slug */
async function unitSaya(cookies, slug) {
    const userId = await getCurrentUserId(cookies, undefined);
    if (!userId) throw new LandingError('Silakan login ulang', 401);
    const unit = await db.query.unitBisnis.findFirst({ where: and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, userId)) });
    if (!unit) throw new LandingError('Unit tidak ditemukan', 404);
    return unit;
}

export const load = async ({ params, cookies, url }) => {
    /** @type {any} */
    let unit;
    try { unit = await unitSaya(cookies, params.slug); } catch (e) {
        if (e instanceof LandingError) throw error(e.status, e.message);
        throw e;
    }
    const baris = await db.select().from(landingPages).where(eq(landingPages.unitId, unit.id)).orderBy(desc(landingPages.id));
    const [stat, toko] = await Promise.all([statistikHalaman(db, baris.map((b) => b.id)), alamatToko(db, unit.id)]);
    return {
        unit,
        toko,
        asal: url.origin,
        pages: baris.map((b) => {
            const dok = dokEditor(b);
            // cukup bagian atasnya untuk gambar kecil di daftar
            return { id: b.id, title: b.title, pageSlug: b.pageSlug, isActive: Boolean(b.isActive), adaDraf: infoIsi(b).adaDraf, ...stat[b.id], dok: { ...dok, bagian: dok.bagian.slice(0, 3) } };
        })
    };
};

/** @param {(ctx: { unit: any, data: FormData }) => Promise<any>} kerja @returns {import('@sveltejs/kit').Action} */
const aksi = (kerja) => async ({ request, params, cookies }) => {
    try {
        const unit = await unitSaya(cookies, String(params.slug));
        return (await kerja({ unit, data: await request.formData() })) ?? { success: true };
    } catch (err) {
        if (err instanceof LandingError) return fail(err.status, { error: err.message });
        if (/** @type {any} */ (err)?.status === 303) throw err; // redirect
        return fail(500, { error: 'Gagal: ' + pesanAman(err) });
    }
};

export const actions = {
    create: aksi(async ({ unit, data }) => {
        const h = await buatHalaman(db, { unitId: unit.id, judul: String(data.get('title') || ''), template: String(data.get('template') || ''), namaUnit: unit.namaUnit });
        // Langsung ke editor (dulu tombol "Buat & Edit" hanya kembali ke daftar)
        throw redirect(303, `/ecommerce/${unit.slug}/landing-page/${h.id}/edit`);
    }),
    gandakan: aksi(({ unit, data }) => gandakanHalaman(db, unit.id, data.get('page_id')).then(() => ({ success: true }))),
    toggle: aksi(async ({ unit, data }) => {
        // Menayangkan dari daftar = sama dengan tombol Terbitkan di editor: versi terakhir yang disimpan
        const id = Number(data.get('page_id'));
        const [b] = await db.select({ aktif: landingPages.isActive }).from(landingPages).where(and(eq(landingPages.id, id), eq(landingPages.unitId, unit.id))).limit(1);
        if (!b) throw new LandingError('Halaman tidak ditemukan', 404);
        await simpanHalaman(db, unit.id, id, { aksi: b.aktif ? 'tarik' : 'terbit' });
    }),
    delete: aksi(({ unit, data }) => hapusHalaman(db, unit.id, data.get('page_id')).then(() => ({ success: true })))
};
