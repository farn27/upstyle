import crypto from 'crypto';
import { error, redirect } from '@sveltejs/kit';
import { signState } from '$lib/server/crypto.js';
import { adapter } from '$lib/server/iklan/platform.js';
import { alamatBalik, JALUR_KEMBALI } from '$lib/server/iklan/koneksi.js';
import { IklanError, pastikanTabelIklan } from '$lib/server/iklan/tabel.js';
import { unitMilikSaya } from '$lib/server/iklan/unit.js';

/** Mulai menghubungkan akun iklan. */
export async function GET({ url, params, cookies }) {
	let tujuan;
	try {
		const a = adapter(params.platform), unit = await unitMilikSaya(cookies, url.searchParams.get('unit'));
		if (!a.siap()) throw new IklanError('Koneksi platform ini belum diaktifkan di server.', 503);
		await pastikanTabelIklan();
		// Izin harus kembali ke peramban yang memulainya: tanpa ini, orang lain bisa dipancing menyetujui izin untuk unit orang asing
		const sidik = crypto.randomBytes(24).toString('base64url');
		const state = signState({ j: 'iklan', p: params.platform, unitId: unit.id, slug: unit.slug, u: unit.userId, n: sidik, x: Date.now() + 15 * 60000 });
		if (!state) throw new IklanError('Kunci enkripsi server belum diatur.', 503);
		cookies.set('iklan_izin', sidik, { path: JALUR_KEMBALI, httpOnly: true, secure: url.protocol === 'https:', sameSite: 'lax', maxAge: 900 });
		tujuan = a.alamatIzin({ state, balik: alamatBalik(params.platform, url.origin) });
	} catch (e) { if (e instanceof IklanError) throw error(e.status, e.message); throw e; }
	throw redirect(302, tujuan);
}
