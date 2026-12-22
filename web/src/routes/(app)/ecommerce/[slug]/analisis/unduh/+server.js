import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/drizzle';
import { landingPages } from '$lib/server/schema';
import { LandingError } from '$lib/server/landingPage';
import { bacaRentang, laporan } from '$lib/server/analisisLanding';
import { MEDIA, keCsv, namaSumber } from '$lib/landing/asal.js';
import { _unitSaya } from '../+page.server.js';

/** Laporan sebagai CSV: per iklan, atau per hari. */
export async function GET({ params, cookies, url }) {
	try {
		const unit = await _unitSaya(cookies, params.slug);
		const halaman = await db.select({ id: landingPages.id, title: landingPages.title }).from(landingPages).where(eq(landingPages.unitId, unit.id));
		const r = bacaRentang(url.searchParams), harian = url.searchParams.get('isi') === 'harian';
		const l = await laporan(unit.id, r, { halaman: halaman.find((h) => String(h.id) === url.searchParams.get('halaman'))?.id ?? null, daftarHalaman: halaman });
		const isi = harian
			? [['Tanggal', 'Kunjungan', 'Pesanan', 'Omzet'], ...l.harian.map((h) => [h.tanggal, h.kunjungan, h.pesanan, h.omzet])]
			: [['Sumber', 'Jenis', 'Promo', 'Konten', 'Kunjungan', 'Klik tombol', 'Kontak masuk', 'Pesanan', 'Dibayar', 'Omzet', 'Biaya iklan'], ...l.asal.map((a) => [namaSumber(a.sumber), MEDIA[a.media] || a.media, a.kampanye, a.konten, a.kunjungan, a.klik, a.kontak, a.pesanan, a.dibayar, a.omzet, l.adaBiaya ? a.biaya : ''])];
		return new Response(keCsv(isi), { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'private, no-store', 'content-disposition': `attachment; filename="analisis-${harian ? 'harian' : 'iklan'}-${r.dari}-${r.sampai}.csv"` } });
	} catch (e) {
		if (e instanceof LandingError) throw error(e.status, e.message);
		throw e;
	}
}
