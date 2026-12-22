import { json } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { getCurrentUserId } from '$lib/server/getUser';
import { log } from '$lib/server/logger';
import { LandingError, produkUnit } from '$lib/server/landingPage';
import { buatHalamanAI, pilihTemplate, unitUntukAI } from '$lib/server/landingAi';

export const config = { maxDuration: 60 };

/** Produk yang bisa dipilih untuk halaman. */
export const GET = async ({ params, cookies }) => {
	try {
		const unit = await unitUntukAI(db, await getCurrentUserId(cookies, undefined), String(params.slug));
		return json({ success: true, data: { usaha: unit.namaUnit, produk: (await produkUnit(db, unit.id, 60)).map((p) => ({ id: p.id, nama: p.nama, hargaJual: p.hargaJual, foto: p.foto })) } });
	} catch (err) {
		if (err instanceof LandingError) return json({ success: false, pesan: err.message }, { status: err.status });
		log.api.error({ err }, '[Landing] Daftar produk untuk AI gagal');
		return json({ success: false, pesan: 'Produk belum bisa dimuat.' }, { status: 500 });
	}
};

/** Buat halaman dengan AI. langkah 'pilih' = cari template, 'tulis' = isi dan simpan sebagai draf. */
export const POST = async ({ params, request, cookies }) => {
	try {
		const userId = await getCurrentUserId(cookies, undefined);
		const unit = await unitUntukAI(db, userId, String(params.slug));
		const teks = await request.text();
		if (teks.length > 20_000) throw new LandingError('Ceritanya terlalu panjang', 413);
		/** @type {any} */
		let b;
		try { b = JSON.parse(teks) || {}; } catch { throw new LandingError('Permintaan tidak dikenal'); }
		const p = { userId: Number(userId), unit, cerita: b.cerita, produkIds: b.produk };
		if (b.langkah === 'pilih') return json({ success: true, data: await pilihTemplate(db, p) });
		const h = await buatHalamanAI(db, { ...p, template: b.template, animasi: b.animasi, judul: b.judul });
		return json({ success: true, data: { ...h, buka: `/ecommerce/${unit.slug}/landing-page/${h.id}/edit?ai=1` } });
	} catch (err) {
		if (err instanceof LandingError) return json({ success: false, pesan: err.message }, { status: err.status });
		log.api.error({ err }, '[Landing] Buat dengan AI gagal');
		return json({ success: false, pesan: 'Belum berhasil. Coba lagi sebentar.' }, { status: 500 });
	}
};
