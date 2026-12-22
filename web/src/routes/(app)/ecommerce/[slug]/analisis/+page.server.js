import { error, fail } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/drizzle';
import { landingPages, unitBisnis } from '$lib/server/schema';
import { getCurrentUserId } from '$lib/server/getUser';
import { pesanAman } from '$lib/server/pesanAman';
import { todayStrWIB } from '$lib/server/dateUtils';
import { log } from '$lib/server/logger';
import { LandingError, alamatToko } from '$lib/server/landingPage';
import { bacaRentang, buatTautan, catatBiaya, catatPenjualanWa, daftarBiaya, daftarTautan, daftarWa, hapusBiaya, hapusPenjualanWa, hapusTautan, laporan } from '$lib/server/analisisLanding';

/** @param {import('@sveltejs/kit').Cookies} cookies @param {string} slug */
export async function _unitSaya(cookies, slug) {
	const userId = await getCurrentUserId(cookies, undefined);
	if (!userId) throw new LandingError('Silakan login ulang', 401);
	const unit = await db.query.unitBisnis.findFirst({ where: and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, userId)) });
	if (!unit) throw new LandingError('Unit tidak ditemukan', 404);
	return unit;
}
const TAB = ['laporan', 'tautan', 'biaya', 'whatsapp'];

export const load = async ({ params, cookies, url, depends }) => {
	depends('analisis:data');
	try {
		const unit = await _unitSaya(cookies, params.slug);
		const halaman = await db.select({ id: landingPages.id, title: landingPages.title, pageSlug: landingPages.pageSlug, isActive: landingPages.isActive }).from(landingPages).where(eq(landingPages.unitId, unit.id)).orderBy(desc(landingPages.id));
		const tab = TAB.includes(url.searchParams.get('tab') || '') ? String(url.searchParams.get('tab')) : 'laporan';
		const rentang = bacaRentang(url.searchParams);
		// Halaman milik unit lain di alamat diabaikan
		const pilih = halaman.find((h) => String(h.id) === url.searchParams.get('halaman'))?.id ?? null;
		const dasar = { unit, halaman, tab, rentang, pilih, asal: url.origin, hariIni: todayStrWIB(), toko: await alamatToko(db, unit.id), laporan: null, biaya: null, tautan: null, wa: null };
		if (tab === 'laporan') return { ...dasar, laporan: await laporan(unit.id, rentang, { halaman: pilih, daftarHalaman: halaman }) };
		if (tab === 'tautan') return { ...dasar, tautan: await daftarTautan(unit.id) };
		if (tab === 'biaya') return { ...dasar, biaya: await daftarBiaya(unit.id) };
		return { ...dasar, wa: await daftarWa(unit.id) };
	} catch (e) {
		if (e instanceof LandingError) throw error(e.status, e.message);
		log.api.error({ err: e }, '[Analisis] Gagal memuat');
		throw error(500, 'Data analisis gagal dimuat. Coba lagi sebentar.');
	}
};

/** @param {string} nama @param {(unitId: number, d: Record<string, string>) => Promise<any>} kerja @returns {import('@sveltejs/kit').Action} */
const aksi = (nama, kerja) => async ({ request, params, cookies }) => {
	/** @type {Record<string, string>} */
	let isian = {};
	try {
		const unit = await _unitSaya(cookies, String(params.slug));
		isian = Object.fromEntries([...(await request.formData()).entries()].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, String(v).slice(0, 300)]));
		return { success: true, aksi: nama, id: (await kerja(unit.id, isian)) ?? null };
	} catch (err) {
		if (err instanceof LandingError) return fail(err.status, { aksi: nama, error: err.message, isian });
		log.api.error({ err }, `[Analisis] ${nama}`);
		return fail(500, { aksi: nama, error: 'Gagal: ' + pesanAman(err), isian });
	}
};
export const actions = {
	tautan: aksi('tautan', buatTautan),
	hapusTautan: aksi('hapusTautan', (u, d) => hapusTautan(u, d.id)),
	biaya: aksi('biaya', catatBiaya),
	hapusBiaya: aksi('hapusBiaya', (u, d) => hapusBiaya(u, d.id)),
	penjualan: aksi('penjualan', catatPenjualanWa),
	hapusPenjualan: aksi('hapusPenjualan', (u, d) => hapusPenjualanWa(u, d.id))
};
