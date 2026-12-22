import { json } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { unitBisnis } from '$lib/server/schema';
import { eq, and } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { log } from '$lib/server/logger';
import { BATAS_ISI, LandingError, simpanHalaman } from '$lib/server/landingPage';

/** Simpan dari editor (otomatis & tombol). Badan: { aksi, dok?, judul?, alamat?, rev } */
export async function PUT({ params, request, cookies }) {
	try {
		const userId = await getCurrentUserId(cookies, undefined);
		if (!userId) throw new LandingError('Sesi berakhir. Login ulang di tab lain, lalu simpan lagi.', 401);
		const [unit] = await db.select({ id: unitBisnis.id }).from(unitBisnis).where(and(eq(unitBisnis.slug, params.slug), eq(unitBisnis.userId, userId))).limit(1);
		if (!unit) throw new LandingError('Unit tidak ditemukan', 404);
		const mentah = await request.text();
		if (mentah.length > BATAS_ISI) throw new LandingError('Isi halaman terlalu besar', 413);
		/** @type {any} */
		let b;
		try { b = JSON.parse(mentah); } catch { b = null; }
		if (!b || !['draf', 'terbit', 'tarik', 'buang'].includes(b.aksi)) throw new LandingError('Permintaan tidak dikenal');
		if (b.dok !== undefined && !Array.isArray(b.dok?.bagian)) throw new LandingError('Isi halaman tidak valid');
		return json({ success: true, ...(await simpanHalaman(db, unit.id, params.pageId, b)) });
	} catch (err) {
		if (err instanceof LandingError) return json({ success: false, pesan: err.message }, { status: err.status });
		log.api.error({ err }, '[Landing] Gagal menyimpan halaman');
		return json({ success: false, pesan: 'Gagal menyimpan. Periksa koneksi lalu coba lagi.' }, { status: 500 });
	}
}
