/**
 * Isi beranda pemilik: omzet semua unit, daftar unit, dan hal yang perlu dicek hari ini.
 * Omzet = transaksi MASUK, sama dengan dasbor unit, Analisis Cerdas, dan jawaban chat.
 */
import { db } from '$lib/server/drizzle';
import { and, asc, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import { ecommerceOrders, payables, products, receivables, transaksi, unitBisnis } from '$lib/server/schema';
import { kalender, geserHari } from '$lib/server/chatKonteks';

const HARI_GRAFIK = 14;
/** Hutang yang jatuh tempo sampai sekian hari ke depan ikut ditampilkan */
const HARI_TEMPO = 7;

/**
 * Awal bulan lalu, dan tanggal yang sama di bulan lalu (31 Maret → 28/29 Februari).
 * @param {string} hariIni
 */
export function pembandingBulan(hariIni) {
	const [t, b, h] = hariIni.split('-').map(Number);
	const awal = new Date(Date.UTC(t, b - 2, 1));
	const akhir = new Date(Date.UTC(t, b - 1, 0)).getUTCDate();
	const bulan = awal.toISOString().slice(0, 8);
	return { dari: `${bulan}01`, sampai: `${bulan}${String(Math.min(h, akhir)).padStart(2, '0')}` };
}

/**
 * @param {number} userId
 * @param {{ sekarang?: Date }} [opsi]
 */
export async function dataBeranda(userId, opsi = {}) {
	const hariIni = kalender(opsi.sekarang).hariIni;
	const units = await db
		.select({ id: unitBisnis.id, nama: unitBisnis.namaUnit, slug: unitBisnis.slug, kategori: unitBisnis.kategori })
		.from(unitBisnis)
		.where(eq(unitBisnis.userId, userId));
	if (!units.length) return { hariIni, units: [], omzet: null, perlu: [] };

	const ids = units.map((u) => u.id);
	const awalBulan = `${hariIni.slice(0, 7)}-01`;
	const banding = pembandingBulan(hariIni);
	const awalGrafik = geserHari(hariIni, 1 - HARI_GRAFIK);
	const mulai = [banding.dari, awalGrafik].sort()[0];
	const hari = sql`DATE_FORMAT(${transaksi.tanggal}, '%Y-%m-%d')`;
	const jumlah = sql`COUNT(*)`;
	const tempo = geserHari(hariIni, HARI_TEMPO);
	const produkTipis = and(inArray(products.unitId, ids), isNull(products.deletedAt), lte(products.stok, products.minStok));

	const [harian, tipis, contohTipis, hutang, piutang, pesanan] = await Promise.all([
		db
			.select({
				unitId: transaksi.unitId,
				hari,
				masuk: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`,
				keluar: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)`
			})
			.from(transaksi)
			.where(and(inArray(transaksi.unitId, ids), sql`${transaksi.tanggal} >= ${mulai + ' 00:00:00'} AND ${transaksi.tanggal} < ${geserHari(hariIni, 1) + ' 00:00:00'}`))
			.groupBy(transaksi.unitId, hari),
		db.select({ unitId: products.unitId, n: jumlah }).from(products).where(produkTipis).groupBy(products.unitId),
		db.select({ nama: products.nama, stok: products.stok }).from(products).where(produkTipis).orderBy(asc(products.stok), asc(products.nama)).limit(3),
		db
			.select({ unitId: payables.unitId, n: jumlah, total: sql`SUM(${payables.nominal} - COALESCE(${payables.sudahDibayar}, 0))`, lewat: sql`SUM(CASE WHEN ${payables.jatuhTempo} < ${hariIni} THEN 1 ELSE 0 END)` })
			.from(payables)
			.where(and(inArray(payables.unitId, ids), inArray(payables.status, ['BELUM_BAYAR', 'SEBAGIAN']), sql`${payables.jatuhTempo} <= ${tempo}`))
			.groupBy(payables.unitId),
		db
			.select({ unitId: receivables.unitId, n: jumlah, total: sql`SUM(${receivables.nominal} - COALESCE(${receivables.sudahDibayar}, 0))` })
			.from(receivables)
			.where(and(inArray(receivables.unitId, ids), inArray(receivables.status, ['BELUM_BAYAR', 'SEBAGIAN']), sql`${receivables.jatuhTempo} <= ${hariIni}`))
			.groupBy(receivables.unitId),
		db
			.select({ unitId: ecommerceOrders.unitId, n: jumlah, total: sql`SUM(${ecommerceOrders.totalAmount})` })
			.from(ecommerceOrders)
			.where(and(inArray(ecommerceOrders.unitId, ids), inArray(ecommerceOrders.paymentStatus, ['PENDING', 'PAID']), eq(ecommerceOrders.shippingStatus, 'PENDING')))
			.groupBy(ecommerceOrders.unitId)
	]);

	const baris = harian.map((r) => ({ unitId: r.unitId, hari: String(r.hari), masuk: Number(r.masuk), keluar: Number(r.keluar) }));
	const total = (/** @type {'masuk' | 'keluar'} */ apa, /** @type {string} */ dari, /** @type {string} */ sampai, /** @type {number} */ unit = 0) =>
		baris.reduce((a, r) => (r.hari >= dari && r.hari <= sampai && (!unit || r.unitId === unit) ? a + r[apa] : a), 0);

	const slug = new Map(units.map((u) => [u.id, u.slug]));
	/**
	 * Satu baris per hal, dijumlah dari semua unit; tautannya ke unit yang jumlahnya paling banyak.
	 * @param {string} jenis @param {{ unitId: number, n: unknown, total?: unknown, lewat?: unknown }[]} rows @param {(slug: string) => string} href
	 */
	const hal = (jenis, rows, href) => {
		const n = rows.reduce((a, r) => a + Number(r.n), 0);
		if (!n) return [];
		const utama = rows.reduce((a, r) => (Number(r.n) > Number(a.n) ? r : a));
		return [{ jenis, n, total: rows.reduce((a, r) => a + Number(r.total || 0), 0), lewat: rows.reduce((a, r) => a + Number(r.lewat || 0), 0), unit: rows.length, href: href(String(slug.get(utama.unitId))) }];
	};

	return {
		hariIni,
		units: units
			.map((u) => ({ ...u, hariIni: total('masuk', hariIni, hariIni, u.id), bulanIni: total('masuk', awalBulan, hariIni, u.id) }))
			.sort((a, b) => b.bulanIni - a.bulanIni || b.id - a.id),
		omzet: {
			hariIni: total('masuk', hariIni, hariIni),
			kemarin: total('masuk', geserHari(hariIni, -1), geserHari(hariIni, -1)),
			keluarHariIni: total('keluar', hariIni, hariIni),
			bulanIni: total('masuk', awalBulan, hariIni),
			keluarBulanIni: total('keluar', awalBulan, hariIni),
			bulanLalu: total('masuk', banding.dari, banding.sampai),
			banding,
			harian: Array.from({ length: HARI_GRAFIK }, (_, i) => {
				const h = geserHari(awalGrafik, i);
				return { hari: h, masuk: total('masuk', h, h) };
			})
		},
		perlu: [
			...hal('pesanan', pesanan, (s) => `/ecommerce/${s}/orders`),
			...hal('hutang', hutang, (s) => `/finance/${s}/hutang`),
			...hal('piutang', piutang, (s) => `/finance/${s}/piutang`),
			...hal('stok', tipis, (s) => `/finance/${s}/produk`).map((x) => ({ ...x, contoh: contohTipis.map((p) => ({ nama: String(p.nama), stok: Number(p.stok) })) }))
		]
	};
}
