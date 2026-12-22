/**
 * Hapus satu transaksi beserta efeknya, di dalam db.transaction yang sama:
 * - stok produk dikembalikan (hanya penjualan / MASUK)
 * - jurnal double-entry yang dibuat form entry (sourceType 'TRX') ikut dihapus
 *
 * Baris yang berasal dari order kasir, retur kasir, atau pesanan online DITOLAK: jurnalnya per order, bukan per
 * baris. Dulu baris kasir bisa dihapus: stok kembali tetapi pendapatan & kas tetap di laporan, dan bila ordernya
 * diretur sesudahnya stok kembali dua kali.
 */
import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaksi, products, journalEntries, journalEntryLines, posOrders, posOrderItems, posReturns, ecommerceOrders } from '$lib/server/schema';
import { deltaStokSaatHapus } from '$lib/financeDashboard';
import { TransaksiError } from '$lib/server/catatTransaksi';
import { pastikanPeriodeTerbuka } from '$lib/server/periodeTutup';

/**
 * Tolak bila baris ini milik order kasir / retur / pesanan online yang masih ada datanya.
 * Catatan manual yang kebetulan berawalan sama tetap bisa dihapus.
 * @param {any} tx @param {number} unitId @param {any} trx
 */
async function pastikanBukanDariOrder(tx, unitId, trx) {
	const ket = String(trx.keterangan || '');

	const retur = ket.match(/^Refund retur POS (RET-\S+)/);
	if (retur) {
		const [ada] = await tx.select({ id: posReturns.id }).from(posReturns).where(and(eq(posReturns.unitId, unitId), eq(posReturns.returnNumber, retur[1]))).limit(1);
		if (ada) throw new TransaksiError('Ini catatan retur kasir, jadi tidak bisa dihapus dari Riwayat.', 409);
	}

	const online = ket.match(/^(?:Batal pesanan|Pesanan) online (\S+?)(?::|$)/);
	if (online) {
		const [ada] = await tx.select({ id: ecommerceOrders.id }).from(ecommerceOrders).where(and(eq(ecommerceOrders.unitId, unitId), eq(ecommerceOrders.orderNumber, online[1]))).limit(1);
		if (ada) throw new TransaksiError(`Ini catatan pesanan online ${online[1]}. Batalkan dari menu Pesanan Online supaya stok dan jurnalnya ikut kembali.`, 409);
	}

	// Kasir menyimpan nama metode ("TUNAI"), form entri menyimpan ID akun kas ("12")
	if (ket.startsWith('Penjualan POS: ') && !/^\d+$/.test(String(trx.metodeBayar || ''))) {
		const [ada] = await tx
			.select({ nomor: posOrders.orderNumber })
			.from(posOrders)
			.innerJoin(posOrderItems, eq(posOrderItems.orderId, posOrders.id))
			.where(and(eq(posOrders.unitId, unitId), sql`${posOrders.createdAt} BETWEEN ${trx.tanggal} - INTERVAL 5 SECOND AND ${trx.tanggal} + INTERVAL 5 SECOND`, trx.productId ? eq(posOrderItems.productId, trx.productId) : undefined))
			.orderBy(sql`ABS(TIMESTAMPDIFF(SECOND, ${posOrders.createdAt}, ${trx.tanggal}))`)
			.limit(1);
		if (ada) throw new TransaksiError(`Ini penjualan kasir ${ada.nomor}. Batalkan lewat Retur di menu Kasir supaya stok, kas, dan jurnalnya ikut kembali.`, 409);
	}
}

/**
 * @param {any} tx  transaksi Drizzle (dari db.transaction)
 * @param {{ unitId: number, trxId: number }} params
 * @returns {Promise<null | { trx: any, stokDikembalikan: number, jurnalTerhapus: number }>}
 */
export async function hapusTransaksi(tx, { unitId, trxId }) {
	const trx = await tx.query.transaksi.findFirst({
		where: and(eq(transaksi.id, trxId), eq(transaksi.unitId, unitId))
	});
	if (!trx) return null;
	await pastikanBukanDariOrder(tx, unitId, trx);
	await pastikanPeriodeTerbuka(tx, unitId, trx.tanggal);

	const delta = deltaStokSaatHapus(trx);
	if (delta) {
		await tx
			.update(products)
			.set({ stok: sql`${products.stok} + ${delta}` })
			.where(and(eq(products.id, trx.productId), eq(products.unitId, unitId)));
	}

	/** @type {{ id: number }[]} */
	const jurnal = await tx
		.select({ id: journalEntries.id })
		.from(journalEntries)
		.where(
			and(
				eq(journalEntries.unitId, unitId),
				inArray(journalEntries.sourceType, ['TRX', 'TRX_HPP']),
				eq(journalEntries.sourceId, String(trxId))
			)
		);
	if (jurnal.length > 0) {
		const ids = jurnal.map((j) => j.id);
		await tx.delete(journalEntryLines).where(inArray(journalEntryLines.journalId, ids));
		await tx.delete(journalEntries).where(inArray(journalEntries.id, ids));
	}

	await tx.delete(transaksi).where(and(eq(transaksi.id, trxId), eq(transaksi.unitId, unitId)));

	return { trx, stokDikembalikan: delta, jurnalTerhapus: jurnal.length };
}
