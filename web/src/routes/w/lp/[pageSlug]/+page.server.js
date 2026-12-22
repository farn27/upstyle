import { error, fail, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { landingPages, unitBisnis } from '$lib/server/schema';
import { and, eq } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { checkRateLimit, getClientIP } from '$lib/server/rateLimit';
import { log } from '$lib/server/logger';
import { saringJadwal } from '$lib/landing/model.js';
import { tandaiKontak } from '$lib/server/analisisLanding';
import { LandingError, dataPublik, dokEditor, dokTerbit, terimaFormulir } from '$lib/server/landingPage';

/** @param {string} pageSlug */
const cari = async (pageSlug) => (await db.select().from(landingPages).where(eq(landingPages.pageSlug, pageSlug)).limit(1))[0];

export const load = async ({ params, url, cookies, setHeaders }) => {
    const baris = await cari(params.pageSlug);
    if (!baris) throw error(404, 'Halaman tidak ditemukan');

    // Pratinjau draf: hanya pemilik. Dulu tombol Preview untuk halaman yang belum terbit selalu berakhir 404.
    if (url.searchParams.has('pratinjau')) {
        setHeaders({ 'cache-control': 'private, no-store' });
        const userId = await getCurrentUserId(cookies, undefined);
        const [milik] = userId ? await db.select({ id: unitBisnis.id }).from(unitBisnis).where(and(eq(unitBisnis.id, baris.unitId), eq(unitBisnis.userId, userId))).limit(1) : [];
        if (!milik) throw error(404, 'Halaman tidak ditemukan');
        const dok = dokEditor(baris);
        return { id: baris.id, judul: baris.title, dok, ...(await dataPublik(db, baris.unitId, dok)), pratinjau: true, terkirim: '', asal: url.origin + url.pathname };
    }

    if (!baris.isActive) throw error(404, 'Halaman tidak ditemukan atau tidak aktif');
    const dok = saringJadwal(dokTerbit(baris));
    // CDN menyimpan sebentar supaya iklan ramai tetap cepat. Isi halaman sama untuk semua pengunjung (tidak membaca sesi).
    setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=60' });
    return { id: baris.id, judul: baris.title, dok, ...(await dataPublik(db, baris.unitId, dok)), pratinjau: false, terkirim: (url.searchParams.get('terkirim') || '').slice(0, 40), asal: url.origin + url.pathname };
};

export const actions = {
    kirim: async ({ request, params, url }) => {
        const data = await request.formData();
        const id = String(data.get('elemen') || '').slice(0, 40);
        const isian = Object.fromEntries([...data.entries()].filter(([k, v]) => /^f\d+$/.test(k) && typeof v === 'string'));
        const batas = await checkRateLimit({ key: getClientIP(request), prefix: 'rl:lp', limit: 10, windowSec: 600 });
        if (!batas.allowed) return fail(429, { id, isian, pesan: 'Terlalu banyak kiriman. Coba lagi beberapa menit.' });
        try {
            const baris = await cari(params.pageSlug);
            if (!baris || !baris.isActive) return fail(404, { id, isian, pesan: 'Halaman ini belum diterbitkan, jadi formulirnya belum menerima data.' });
            const hasil = await terimaFormulir(db, baris, data);
            if (!hasil.robot) await tandaiKontak(baris.id, data.get('kunci'));
        } catch (err) {
            if (err instanceof LandingError) return fail(err.status, { id, isian, pesan: err.message });
            log.api.error({ err }, '[Landing] Gagal menyimpan formulir');
            return fail(500, { id, isian, pesan: 'Data belum terkirim. Coba lagi sebentar.' });
        }
        // Alihkan supaya muat ulang halaman tidak mengirim data dua kali
        throw redirect(303, `${url.pathname}?terkirim=${encodeURIComponent(id)}#e-${encodeURIComponent(id)}`);
    }
};
