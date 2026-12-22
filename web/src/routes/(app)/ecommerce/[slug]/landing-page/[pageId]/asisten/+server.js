import { json } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { getCurrentUserId } from '$lib/server/getUser';
import { log } from '$lib/server/logger';
import { BATAS_ISI, LandingError, halamanMilik } from '$lib/server/landingPage';
import { perintahHalaman, unitUntukAI } from '$lib/server/landingAi';

export const config = { maxDuration: 60 };

/** Ubah halaman lewat perintah. Mengembalikan operasi; editor yang menerapkannya sebagai satu langkah undo. */
export const POST = async ({ params, request, cookies }) => {
	try {
		const userId = await getCurrentUserId(cookies, undefined);
		const unit = await unitUntukAI(db, userId, String(params.slug));
		await halamanMilik(db, unit.id, params.pageId);
		const teks = await request.text();
		if (teks.length > BATAS_ISI) throw new LandingError('Halamannya terlalu besar', 413);
		/** @type {any} */
		let b;
		try { b = JSON.parse(teks) || {}; } catch { throw new LandingError('Permintaan tidak dikenal'); }
		return json({ success: true, data: await perintahHalaman(db, { userId: Number(userId), unit, perintah: b.perintah, dok: b.dok, pilih: b.pilih, riwayat: b.riwayat }) });
	} catch (err) {
		if (err instanceof LandingError) return json({ success: false, pesan: err.message }, { status: err.status });
		log.api.error({ err }, '[Landing] Asisten gagal');
		return json({ success: false, pesan: 'Belum berhasil. Coba lagi sebentar.' }, { status: 500 });
	}
};
