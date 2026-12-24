import { error } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { produkUnit } from '$lib/server/landingPage';
import { log } from '$lib/server/logger';
import { LATAR, bisaFotoAI, bisaVideoAI, sisaMediaAI } from '$lib/server/iklan/ai.js';
import { daftarMedia } from '$lib/server/iklan/media.js';
import { IklanError } from '$lib/server/iklan/tabel.js';
import { unitMilikSaya } from '$lib/server/iklan/unit.js';

export const load = async ({ params, cookies, url, depends }) => {
	depends('iklan:media');
	try {
		const unit = await unitMilikSaya(cookies, params.slug), tab = ['otomatis', 'foto', 'video', 'teks', 'pustaka'].includes(url.searchParams.get('tab') || '') ? String(url.searchParams.get('tab')) : 'otomatis';
		const [media, produk, foto, video] = await Promise.all([daftarMedia(unit.id), produkUnit(db, unit.id), sisaMediaAI(unit.userId, 'foto'), sisaMediaAI(unit.userId, 'video')]);
		return { unit: { id: unit.id, slug: unit.slug, namaUnit: unit.namaUnit }, tab, media, produk: produk.map((p) => ({ id: String(p.id), nama: p.nama, harga: Number(p.hargaJual) || 0, foto: p.foto || '' })), latar: Object.entries(LATAR).map(([k, v]) => [k, v.nama]), ai: { foto: { aktif: bisaFotoAI(), ...foto }, video: { aktif: bisaVideoAI(), ...video } } };
	} catch (e) {
		if (e instanceof IklanError) throw error(e.status, e.message);
		log.api.error({ err: e }, '[Iklan] Studio');
		throw error(500, 'Studio gagal dimuat. Coba lagi sebentar.');
	}
};
