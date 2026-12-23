import { bacaRentang } from '$lib/server/analisisLanding';
import { labaIklan } from '$lib/server/iklan/laba.js';
import { IklanError } from '$lib/server/iklan/tabel.js';
import { unitMilikSaya } from '$lib/server/iklan/unit.js';
import { PUTUSAN } from '$lib/iklan/hitung.js';
import { keCsv } from '$lib/landing/asal.js';

export async function GET({ params, url, cookies }) {
	try {
		const u = await unitMilikSaya(cookies, params.slug), r = bacaRentang(url.searchParams), { baris } = await labaIklan(u.id, r), b = (/** @type {number | null} */ n) => (n == null ? '' : Math.round(n));
		return new Response(keCsv([['Iklan', 'Platform', 'Status', 'Kode promo', 'Biaya', 'Tayang', 'Klik', 'Kunjungan', 'Pesanan lunas', 'Omzet', 'Modal barang', 'Laba setelah iklan', 'Biaya per pesanan', 'Batas biaya per pesanan', 'Kesimpulan'], ...baris.map((x) => [x.nama, x.platform, x.status || '', x.utm || '', b(x.biaya), x.tayang, x.klik, x.kunjungan, x.pesanan, b(x.omzet), b(x.modal), x.modalLengkap ? b(x.laba) : '', b(x.biayaPerPesanan), b(x.batasBiaya), PUTUSAN[x.putusan].nama])]), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="laba-iklan-${r.dari}-${r.sampai}.csv"`, 'cache-control': 'no-store' } });
	} catch (e) { if (e instanceof IklanError) return new Response(e.message, { status: e.status }); throw e; }
}
