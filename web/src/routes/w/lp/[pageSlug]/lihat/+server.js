import { db } from '$lib/server/drizzle';
import { landingPages, unitBisnis } from '$lib/server/schema';
import { and, eq } from 'drizzle-orm';
import { catatKunjungan } from '$lib/server/landingPage';
import { catatKabar, jenisPerangkat } from '$lib/server/analisisLanding';
import { checkRateLimit, getClientIP } from '$lib/server/rateLimit';
import { log } from '$lib/server/logger';

/**
 * Kabar dari halaman publik: kunjungan masuk, tombol ditekan, dan sejauh mana dibaca. Halamannya sendiri disimpan CDN sehingga
 * tidak bisa dihitung di server. Alamat ini terbuka untuk siapa saja, jadi jawabannya selalu 204 dan isinya tidak pernah dipercaya:
 * asal harus situs ini, ukurannya dibatasi, jumlahnya dibatasi per IP (IP hanya untuk pembatas, tidak disimpan), dan robot dibuang.
 */
export async function POST({ params, request, url, locals }) {
	const selesai = () => new Response(null, { status: 204 });
	try {
		const asal = request.headers.get('origin'), ua = request.headers.get('user-agent');
		if ((asal && asal !== url.origin) || Number(request.headers.get('content-length') || 0) > 2048 || !jenisPerangkat(ua)) return selesai();
		const teks = await request.text();
		if (teks.length > 2048) return selesai();
		/** @type {any} */
		let isi = {};
		if (teks) { try { isi = JSON.parse(teks); } catch { return selesai(); } }
		if (!isi || typeof isi !== 'object' || Array.isArray(isi)) return selesai();
		const masuk = isi.m === 1 || !teks; // halaman lama yang masih tersimpan di CDN mengirim kabar kosong

		// Operator seluler membagi satu IP ke banyak orang, jadi batasnya longgar tetapi tetap ada
		const batas = await checkRateLimit({ key: getClientIP(request), prefix: masuk ? 'rl:lplihat' : 'rl:lpkabar', limit: masuk ? 120 : 600, windowSec: 600 });
		if (!batas.allowed) return selesai();
		const [p] = await db.select({ id: landingPages.id, unitId: landingPages.unitId, pemilik: unitBisnis.userId }).from(landingPages).innerJoin(unitBisnis, eq(unitBisnis.id, landingPages.unitId)).where(and(eq(landingPages.pageSlug, params.pageSlug), eq(landingPages.isActive, true))).limit(1);
		// Pemilik yang membuka halamannya sendiri bukan pengunjung
		if (!p || (locals?.user && locals.user.id === p.pemilik)) return selesai();
		if (masuk) await catatKunjungan(p.id);
		if (teks) await catatKabar({ id: p.id, unitId: Number(p.unitId) }, isi, { ua, host: url.host });
	} catch (err) { log.api.error({ err }, '[Analisis] Kabar tidak tercatat'); }
	return selesai();
}
