/** Penjaga: setiap permintaan iklan harus dari pemilik unit yang sedang login. */
import { json } from '@sveltejs/kit';
import { log } from '$lib/server/logger';
import { getCurrentUserId } from '$lib/server/getUser';
import { IklanError, kueri } from './tabel.js';

/** @param {import('@sveltejs/kit').Cookies} cookies @param {unknown} slug */
export async function unitMilikSaya(cookies, slug) {
	const userId = await getCurrentUserId(cookies, undefined);
	if (!userId) throw new IklanError('Sesi berakhir. Login ulang dulu.', 401);
	const [u] = await kueri('SELECT id, slug, nama_unit namaUnit FROM unit_bisnis WHERE slug = ? AND user_id = ?', [String(slug ?? '').slice(0, 255), userId]);
	if (!u) throw new IklanError('Unit tidak ditemukan', 404);
	return { ...u, userId };
}
/** @param {string} nama @param {() => Promise<any>} kerja */
export async function balasJson(nama, kerja) {
	try { return json({ success: true, data: (await kerja()) ?? null }, { headers: { 'cache-control': 'no-store' } }); } catch (e) {
		if (e instanceof IklanError) return json({ success: false, message: e.message }, { status: e.status });
		log.api.error({ err: e }, `[Iklan] ${nama}`);
		return json({ success: false, message: 'Terjadi kesalahan di server. Coba lagi sebentar.' }, { status: 500 });
	}
}
