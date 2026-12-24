import { error, fail } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { produkUnit } from '$lib/server/landingPage';
import { log } from '$lib/server/logger';
import { buatIklan, halamanIklan, tujuanIklan } from '$lib/server/iklan/buat.js';
import { bacaSetelan } from '$lib/server/iklan/kendali.js';
import { kondisiUsaha } from '$lib/server/iklan/laba.js';
import { daftarMedia } from '$lib/server/iklan/media.js';
import { IklanError } from '$lib/server/iklan/tabel.js';
import { unitMilikSaya } from '$lib/server/iklan/unit.js';

export const load = async ({ params, cookies }) => {
	try {
		const unit = await unitMilikSaya(cookies, params.slug), dasar = { unit: { id: unit.id, slug: unit.slug, namaUnit: unit.namaUnit } };
		const [media, produk, tujuan, setelan, usaha] = await Promise.all([daftarMedia(unit.id), produkUnit(db, unit.id), tujuanIklan(unit.id), bacaSetelan(unit.id), kondisiUsaha(unit.id)]);
		/** @type {{ id: string, nama: string }[]} */ let halamanFb = [];
		let galat = '';
		try { halamanFb = await halamanIklan(unit.id); if (!halamanFb.length) galat = 'Akun iklanmu belum punya Halaman Facebook yang boleh beriklan. Tambahkan dulu di Meta Business.'; } catch (e) { if (!(e instanceof IklanError)) throw e; galat = e.message; }
		return { ...dasar, foto: media.filter((/** @type {any} */ m) => m.jenis === 'foto'), produk: produk.map((p) => ({ id: String(p.id), nama: p.nama })), tujuan, setelan, usaha, halamanFb, galat };
	} catch (e) {
		if (e instanceof IklanError) throw error(e.status, e.message);
		log.api.error({ err: e }, '[Iklan] Buat');
		throw error(500, 'Halaman gagal dimuat. Coba lagi sebentar.');
	}
};
export const actions = {
	default: async ({ request, params, cookies, url }) => {
		try {
			const unit = await unitMilikSaya(cookies, params.slug), f = await request.formData();
			const d = Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, String(v).slice(0, 3000)]));
			let tempat = []; try { tempat = JSON.parse(d.tempat || '[]'); } catch { /* diperiksa di bawah */ }
			return { success: true, pesan: await buatIklan(unit.id, { ...d, tempat }, { userId: unit.userId, asal: url.origin }) };
		} catch (e) {
			if (e instanceof IklanError) return fail(e.status, { error: e.message });
			log.api.error({ err: e }, '[Iklan] Buat');
			return fail(500, { error: 'Iklan gagal dibuat karena kesalahan server. Tidak ada iklan yang aktif.' });
		}
	}
};
