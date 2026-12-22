/**
 * Retur POS — SATU logika untuk web (/finance/[slug]/pos/retur) dan mobile (/api/app/pos/returns).
 *
 * - Barang yang diretur HARUS baris dari order tersebut, dan qty tidak boleh melebihi sisa yang belum diretur.
 * - Nominal refund dihitung server dari harga di order (dikurangi diskon order secara proporsional),
 *   bukan dari kiriman klien.
 * - Stok produk DAN variannya dikembalikan + stock log.
 * - Refund = kebalikan jurnal penjualannya (pendapatan, PPN, service, pajak resto; kas/bank yang dulu menerima),
 *   dan HPP yang dulu dijurnal dikembalikan ke Persediaan.
 */
import { randomUUID } from 'crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { posOrders, posOrderItems, posPayments, posReturns, posReturnItems, products, productVariants, riwayatAksi, stockLogs, transaksi } from '$lib/server/schema';
import { pilihAkunDefault } from '$lib/server/catatTransaksi';
import { bagiPembayaran, metodeTunai } from '$lib/server/posCheckout';
import { ambilJurnal, balikHpp, balikJurnal } from '$lib/server/jurnalOtomatis';
import { nowWIB } from '$lib/server/dateUtils';

export class ReturError extends Error {
	/** @param {string} message @param {number} [status] */
	constructor(message, status = 400) {
		super(message);
		this.name = 'ReturError';
		this.status = status;
	}
}

/** @param {unknown} n */
const bulat = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Varian yang terjual pada satu baris order. pos_order_items.variant_id bertipe INT (id varian UUID) sehingga
 * selalu null; varian hanya tersimpan di nama barang: "Kaos - Merah".
 * @param {{ id: string, namaVariasi: string }[]} varian @param {string} namaBarang @param {string} namaProduk
 */
export function varianDariNama(varian, namaBarang, namaProduk) {
	if (namaBarang === namaProduk) return null;
	return (
		varian.find((v) => namaBarang === `${namaProduk} - ${v.namaVariasi}`) ||
		// produk sudah diganti nama setelah terjual: cocokkan akhirannya, nama varian terpanjang dulu
		[...varian].sort((a, b) => b.namaVariasi.length - a.namaVariasi.length).find((v) => namaBarang.endsWith(` - ${v.namaVariasi}`)) ||
		null
	);
}

/**
 * @param {any} db
 * @param {{ unitId: number, pemilikId: number, handledBy: string }} ctx  pemilikId = users.id pemilik unit
 * @param {{ orderId: unknown, reason?: unknown, items: { orderItemId?: unknown, productId?: unknown, qty: unknown }[] }} input
 * @returns {Promise<{ returnId: number, returnNumber: string, totalRefund: number, statusOrder: string }>}
 */
export async function prosesReturPos(db, ctx, input) {
	const orderId = Number(input.orderId);
	if (!Number.isInteger(orderId) || orderId <= 0) throw new ReturError('Order tidak valid');
	if (!Array.isArray(input.items) || input.items.length === 0) throw new ReturError('Pilih minimal 1 barang untuk diretur');

	return db.transaction(async (/** @type {any} */ tx) => {
		const [order] = await tx
			.select()
			.from(posOrders)
			.where(and(eq(posOrders.id, orderId), eq(posOrders.unitId, ctx.unitId)))
			.for('update');
		if (!order) throw new ReturError('Order tidak ditemukan atau bukan milik unit ini', 404);
		if (order.status === 'REFUNDED' || order.status === 'CANCELLED') throw new ReturError('Order ini sudah diretur / dibatalkan', 409);

		/** @type {any[]} */
		const barisOrder = await tx.select().from(posOrderItems).where(eq(posOrderItems.orderId, orderId));
		if (barisOrder.length === 0) throw new ReturError('Order tidak punya barang', 409);

		// Sudah diretur sebelumnya per baris order
		/** @type {Map<number, number>} */
		const sudahDiretur = new Map();
		const terdahulu = await tx
			.select({ orderItemId: posReturnItems.orderItemId, qty: sql`COALESCE(SUM(${posReturnItems.qtyReturned}), 0)` })
			.from(posReturnItems)
			.where(inArray(posReturnItems.orderItemId, barisOrder.map((b) => b.id)))
			.groupBy(posReturnItems.orderItemId);
		for (const t of terdahulu) sudahDiretur.set(Number(t.orderItemId), Number(t.qty));

		// Diskon, PPN, service & pajak resto order dibagi proporsional ke tiap barang: pembeli menerima kembali yang
		// ia bayar untuk barang itu. Dulu rasio dibatasi 1, sehingga PPN/service di luar harga tidak pernah kembali.
		const subtotal = Number(order.subtotal || 0);
		const rasio = subtotal > 0 ? Math.max(0, Number(order.total || 0) / subtotal) : 1;

		/** @type {{ baris: any, qty: number, refund: number }[]} */
		const rencana = [];
		for (const item of input.items) {
			const qty = Number(item?.qty);
			if (!Number.isInteger(qty) || qty <= 0) throw new ReturError('Jumlah retur tidak valid');
			const idBaris = Number(item?.orderItemId);
			const baris = idBaris
				? barisOrder.find((b) => b.id === idBaris)
				: barisOrder.find((b) => item?.productId && String(b.productId) === String(item.productId));
			if (!baris) throw new ReturError('Barang tidak ada di order ini', 404);
			const dipakai = (sudahDiretur.get(baris.id) || 0) + rencana.filter((r) => r.baris.id === baris.id).reduce((s, r) => s + r.qty, 0);
			const sisa = Number(baris.qty) - dipakai;
			if (qty > sisa) throw new ReturError(`Retur ${baris.productName || 'barang'} melebihi jumlah yang dibeli (sisa ${sisa})`, 409);
			rencana.push({ baris, qty, refund: bulat(Number(baris.price) * qty * rasio) });
		}
		const totalRefund = bulat(rencana.reduce((s, r) => s + r.refund, 0));

		const returnNumber = `RET-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
		const [ret] = await tx.insert(posReturns).values({
			returnNumber,
			orderId,
			unitId: ctx.unitId,
			handledBy: String(ctx.handledBy).slice(0, 50),
			totalRefund: String(totalRefund),
			reason: input.reason ? String(input.reason) : null,
			status: 'COMPLETED'
		});
		const returnId = ret.insertId;

		for (const { baris, qty, refund } of rencana) {
			await tx.insert(posReturnItems).values({
				returnId,
				orderItemId: baris.id,
				productId: baris.productId ? String(baris.productId) : null,
				qtyReturned: qty,
				refundAmount: String(refund)
			});
			if (!baris.productId) continue;
			const [produk] = await tx
				.select({ id: products.id, nama: products.nama, stok: products.stok })
				.from(products)
				.where(and(eq(products.id, String(baris.productId)), eq(products.unitId, ctx.unitId)))
				.for('update');
			if (!produk) continue; // produk sudah dihapus permanen: refund tetap dicatat
			await tx.update(products).set({ stok: sql`${products.stok} + ${qty}` }).where(eq(products.id, produk.id));
			// Stok varian ikut kembali (dulu hanya stok produk induk, sehingga varian yang diretur tetap terlihat habis)
			const daftarVarian = await tx.select({ id: productVariants.id, namaVariasi: productVariants.namaVariasi }).from(productVariants).where(eq(productVariants.productId, produk.id));
			const varian = varianDariNama(daftarVarian, String(baris.productName || ''), produk.nama);
			if (varian) await tx.update(productVariants).set({ stok: sql`COALESCE(${productVariants.stok}, 0) + ${qty}` }).where(eq(productVariants.id, varian.id));
			await tx.insert(stockLogs).values({
				id: randomUUID(),
				productId: produk.id,
				userId: String(ctx.pemilikId),
				unitId: ctx.unitId,
				stokAwal: Number(produk.stok || 0),
				perubahan: qty,
				stokAkhir: Number(produk.stok || 0) + qty,
				alasan: 'RETUR',
				keterangan: `Retur POS ${returnNumber} (order ${order.orderNumber})`
			});
		}

		const keterangan = `Refund retur POS ${returnNumber} (order ${order.orderNumber})`;
		const infoJurnal = { unitId: ctx.unitId, userId: ctx.pemilikId, referensi: returnNumber, memo: keterangan, sourceId: returnId };

		// Jurnal refund: kebalikan jurnal penjualannya, sebesar yang dikembalikan
		if (totalRefund > 0) {
			let asal = await ambilJurnal(tx, ctx.unitId, 'POS', orderId);
			if (!asal || asal.baris.length === 0) {
				const { coaId, kasCoaId } = await pilihAkunDefault(tx, ctx.unitId, 'MASUK', order.paymentMethod);
				asal = coaId && kasCoaId ? { id: 0, baris: [{ coaId: kasCoaId, keterangan: '', debit: 1, kredit: 0 }, { coaId, keterangan: '', debit: 0, kredit: 1 }] } : null;
			}
			if (asal) await balikJurnal(tx, { ...infoJurnal, nomor: `JRN-${returnNumber}`, sourceType: 'POS_RETUR' }, asal, totalRefund);
		}
		await balikHpp(
			tx,
			{ ...infoJurnal, nomor: `HPP-${returnNumber}`, sourceType: 'POS_RETUR_HPP' },
			await ambilJurnal(tx, ctx.unitId, 'POS_HPP', orderId),
			rencana.map((r) => ({ kunci: r.baris.id, bagian: r.qty / Number(r.baris.qty) }))
		);

		// Arus kas (dasbor & riwayat): uang keluar. qty negatif menandai pengembalian penjualan dan hppTotal negatif
		// membatalkan modalnya, sehingga laba kotor dari barang yang sudah kembali menjadi 0.
		const pembayaran = await tx.select({ method: posPayments.method, amount: posPayments.amount }).from(posPayments).where(eq(posPayments.orderId, orderId));
		const diterima = bagiPembayaran(
			pembayaran.length ? pembayaran.map((/** @type {any} */ p) => ({ method: p.method, amount: Number(p.amount) })) : [{ method: order.paymentMethod, amount: Number(order.total || 0) }],
			Number(order.total || 0)
		);
		const modalKembali = bulat(rencana.reduce((s, r) => s + (Number(r.baris.costTotal || 0) * r.qty) / Number(r.baris.qty), 0));
		if (totalRefund > 0 || modalKembali > 0) {
			await tx.insert(transaksi).values({
				userId: ctx.pemilikId,
				unitId: ctx.unitId,
				tanggal: nowWIB(),
				keterangan,
				nominal: String(totalRefund),
				totalHarga: String(totalRefund),
				hppTotal: String(-modalKembali),
				kategoriTrx: 'KELUAR',
				metodeBayar: order.paymentMethod || 'TUNAI',
				productId: null,
				qty: -rencana.reduce((s, r) => s + r.qty, 0)
			});
			await tx.insert(riwayatAksi).values({ userId: ctx.pemilikId, unitId: ctx.unitId, pesan: `MENCATAT KELUAR: ${keterangan}`, tipe: 'info', waktu: nowWIB() });
		}

		// Bagian tunai dari refund keluar dari laci: kurangi kas shift yang sedang terbuka
		const totalDiterima = diterima.reduce((s, p) => s + p.amount, 0);
		const tunai = diterima.filter((p) => metodeTunai(p.method)).reduce((s, p) => s + p.amount, 0);
		const refundTunai = totalDiterima > 0 ? bulat((totalRefund * tunai) / totalDiterima) : 0;
		if (refundTunai > 0) {
			await tx.execute(sql`UPDATE pos_shifts SET kas_akhir = GREATEST(kas_akhir - ${refundTunai}, 0) WHERE unit_id = ${ctx.unitId} AND status = 'OPEN' ORDER BY id DESC LIMIT 1`);
		}

		// Order dianggap REFUNDED kalau semua barangnya sudah diretur penuh
		const semuaKembali = barisOrder.every((b) => {
			const total = (sudahDiretur.get(b.id) || 0) + rencana.filter((r) => r.baris.id === b.id).reduce((s, r) => s + r.qty, 0);
			return total >= Number(b.qty);
		});
		const statusOrder = semuaKembali ? 'REFUNDED' : order.status;
		if (semuaKembali) await tx.update(posOrders).set({ status: 'REFUNDED' }).where(eq(posOrders.id, orderId));

		return { returnId, returnNumber, totalRefund, statusOrder };
	});
}
