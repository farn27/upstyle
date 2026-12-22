/**
 * Pembukuan pesanan toko online — SATU logika untuk web (/ecommerce/[slug]/orders) dan app (/api/app/orders/[id]).
 *
 * Dulu pesanan online hanya berganti status: stok tidak pernah berkurang dan uangnya tidak pernah masuk laporan.
 *  - menjadi LUNAS    → stok berkurang, transaksi MASUK, jurnal pendapatan + HPP
 *  - batal dari LUNAS → semuanya dibalik
 *
 * Tepat satu kali: baris pesanan dikunci dan hanya PERPINDAHAN status yang dibukukan. Pesanan yang sudah lunas
 * sebelum fitur ini ada tidak punya jurnal, jadi pembatalannya juga tidak membalik apa pun.
 */
import { randomUUID } from 'crypto';
import { and, eq, gte, like, or, sql } from 'drizzle-orm';
import { ecommerceOrders, ecommerceOrderItems, journalEntries, products, productVariants, riwayatAksi, stockLogs, transaksi } from '$lib/server/schema';
import { TransaksiError, pastikanCoaStandar, pilihAkunDefault } from '$lib/server/catatTransaksi';
import { pastikanPeriodeTerbuka } from '$lib/server/periodeTutup';
import { ambilJurnal, bagiProporsional, balikHpp, balikJurnal, bulat2, jurnalHpp, tulisJurnal } from '$lib/server/jurnalOtomatis';
import { nowWIB, todayStrWIB } from '$lib/server/dateUtils';

const STATUS_BAYAR = ['PENDING', 'PAID', 'FAILED', 'EXPIRED'];
const STATUS_KIRIM = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

/** Pembayaran toko online dianggap masuk rekening. */
const METODE = 'TRANSFER';

/**
 * @param {any} db
 * @param {{ unitId: number, userId: number }} ctx  userId = pemilik unit
 * @param {number} orderId
 * @param {{ paymentStatus?: string, shippingStatus?: string }} ubah
 */
export async function ubahStatusPesanan(db, ctx, orderId, ubah) {
	if (!Number.isInteger(orderId) || orderId <= 0) throw new TransaksiError('Pesanan tidak valid', 400);
	if (ubah.paymentStatus && !STATUS_BAYAR.includes(ubah.paymentStatus)) throw new TransaksiError('Status bayar tidak dikenali', 400);
	if (ubah.shippingStatus && !STATUS_KIRIM.includes(ubah.shippingStatus)) throw new TransaksiError('Status kirim tidak dikenali', 400);
	/** @type {Record<string, string>} */
	const nilai = {};
	if (ubah.paymentStatus) nilai.paymentStatus = ubah.paymentStatus;
	if (ubah.shippingStatus) nilai.shippingStatus = ubah.shippingStatus;
	if (Object.keys(nilai).length === 0) throw new TransaksiError('Tidak ada status yang diubah', 400);

	return db.transaction(async (/** @type {any} */ tx) => {
		const [order] = await tx
			.select()
			.from(ecommerceOrders)
			.where(and(eq(ecommerceOrders.id, orderId), eq(ecommerceOrders.unitId, ctx.unitId)))
			.for('update');
		if (!order) throw new TransaksiError('Pesanan tidak ditemukan', 404);

		const dulu = order.paymentStatus || 'PENDING';
		const kini = nilai.paymentStatus || dulu;
		if (dulu !== 'PAID' && kini === 'PAID') await bukukan(tx, ctx, order);
		else if (dulu === 'PAID' && kini !== 'PAID') await batalkan(tx, ctx, order);

		await tx.update(ecommerceOrders).set(nilai).where(eq(ecommerceOrders.id, orderId));
	});
}

/** Barang pesanan beserta nama, modal, dan uang bersihnya (setelah diskon pesanan). @param {any} tx @param {any} order */
async function barangPesanan(tx, order) {
	const rows = await tx
		.select({
			id: ecommerceOrderItems.id, productId: ecommerceOrderItems.productId, variantId: ecommerceOrderItems.variantId,
			qty: ecommerceOrderItems.qty, total: ecommerceOrderItems.total, nama: products.nama, hargaBeli: products.hargaBeli,
			namaVariasi: productVariants.namaVariasi, modalVarian: productVariants.hargaBeli
		})
		.from(ecommerceOrderItems)
		.leftJoin(products, and(eq(products.id, ecommerceOrderItems.productId), eq(products.unitId, order.unitId)))
		.leftJoin(productVariants, and(eq(productVariants.id, ecommerceOrderItems.variantId), eq(productVariants.productId, ecommerceOrderItems.productId)))
		.where(eq(ecommerceOrderItems.ecommerceOrderId, order.id))
		.orderBy(ecommerceOrderItems.productId, ecommerceOrderItems.id); // urutan kunci stok selalu sama
	const bersih = bagiProporsional(rows.map((/** @type {any} */ r) => Number(r.total || 0)), Number(order.totalAmount || 0));
	return rows.map((/** @type {any} */ r, /** @type {number} */ i) => ({
		id: r.id,
		productId: r.nama == null ? null : String(r.productId), // produk milik unit lain / sudah dihapus: stok dilewati
		variantId: r.namaVariasi == null ? null : String(r.variantId),
		qty: Number(r.qty),
		nama: `${r.nama || 'Produk'}${r.namaVariasi ? ` - ${r.namaVariasi}` : ''}`,
		modal: bulat2((Number(r.modalVarian) > 0 ? Number(r.modalVarian) : Number(r.hargaBeli || 0)) * Number(r.qty)),
		bersih: bersih[i]
	}));
}

/** @param {any} tx @param {{ unitId: number, userId: number }} ctx @param {any} b @param {number} arah -1 terjual, +1 kembali @param {string} keterangan */
async function ubahStok(tx, ctx, b, arah, keterangan) {
	if (!b.productId) return;
	const delta = arah * b.qty;
	const [produk] = await tx.select({ stok: products.stok }).from(products).where(and(eq(products.id, b.productId), eq(products.unitId, ctx.unitId))).for('update');
	if (!produk) return;
	const stokAwal = Number(produk.stok || 0);
	if (stokAwal + delta < 0) throw new TransaksiError(`Stok ${b.nama} tidak cukup (sisa ${stokAwal}, dipesan ${b.qty}). Tambah stoknya dulu, lalu tandai lunas lagi.`, 409);
	await tx.update(products).set({ stok: sql`${products.stok} + ${delta}` }).where(eq(products.id, b.productId));
	if (b.variantId) {
		const [v] = await tx
			.update(productVariants)
			.set({ stok: sql`COALESCE(${productVariants.stok}, 0) + ${delta}` })
			.where(and(eq(productVariants.id, b.variantId), arah < 0 ? gte(productVariants.stok, b.qty) : undefined));
		if (!v?.affectedRows) throw new TransaksiError(`Stok varian ${b.nama} tidak cukup. Tambah stoknya dulu, lalu tandai lunas lagi.`, 409);
	}
	await tx.insert(stockLogs).values({
		id: randomUUID(), productId: b.productId, userId: String(ctx.userId), unitId: ctx.unitId,
		stokAwal, perubahan: delta, stokAkhir: stokAwal + delta, alasan: arah < 0 ? 'PENJUALAN' : 'RETUR', keterangan
	});
}

/** @param {any} tx @param {{ unitId: number, userId: number }} ctx @param {any} order */
async function bukukan(tx, ctx, order) {
	await pastikanPeriodeTerbuka(tx, ctx.unitId, todayStrWIB());
	const barang = await barangPesanan(tx, order);
	const total = Number(order.totalAmount || 0);
	const memo = `Pesanan online ${order.orderNumber}`;
	for (const b of barang) await ubahStok(tx, ctx, b, -1, memo);

	if (barang.length > 0) {
		await tx.insert(transaksi).values(
			barang.map((/** @type {any} */ b) => ({
				userId: ctx.userId, unitId: ctx.unitId, tanggal: nowWIB(),
				keterangan: `${memo}: ${b.nama} (${b.qty}x)`.slice(0, 255),
				nominal: String(b.bersih), totalHarga: String(b.bersih), hppTotal: String(b.productId ? b.modal : 0),
				kategoriTrx: 'MASUK', metodeBayar: METODE, productId: b.productId, qty: b.qty
			}))
		);
	}

	await pastikanCoaStandar(tx, ctx.unitId);
	const { coaId, kasCoaId } = await pilihAkunDefault(tx, ctx.unitId, 'MASUK', METODE);
	if (!coaId || !kasCoaId) throw new TransaksiError('Akun pendapatan atau kas/bank belum ada. Lengkapi di Master Data > Akun.', 422);
	const info = { ...ctx, referensi: order.orderNumber, memo, sourceId: order.id };
	await tulisJurnal(tx, { ...info, nomor: `JRN-${order.orderNumber}`, sourceType: 'ONLINE' }, [
		{ coaId: kasCoaId, keterangan: memo, debit: total },
		{ coaId, keterangan: memo, kredit: total }
	]);
	await jurnalHpp(
		tx,
		{ ...info, nomor: `HPP-${order.orderNumber}`, memo: `HPP ${memo}`, sourceType: 'ONLINE_HPP' },
		barang.map((/** @type {any} */ b) => ({ productId: b.productId, nilai: b.modal, kunci: b.id, nama: `${b.nama} (${b.qty}x)` }))
	);
	await tx.insert(riwayatAksi).values({ userId: ctx.userId, unitId: ctx.unitId, pesan: `${memo} lunas: Rp ${total.toLocaleString('id-ID')}`, tipe: 'success', waktu: nowWIB() });
}

/** @param {any} tx @param {{ unitId: number, userId: number }} ctx @param {any} order */
async function batalkan(tx, ctx, order) {
	const jumlahJurnal = async (/** @type {string} */ jenis) => {
		const [r] = await tx.select({ n: sql`COUNT(*)` }).from(journalEntries)
			.where(and(eq(journalEntries.unitId, ctx.unitId), eq(journalEntries.sourceType, jenis), eq(journalEntries.sourceId, String(order.id))));
		return Number(r?.n || 0);
	};
	const asal = await ambilJurnal(tx, ctx.unitId, 'ONLINE', order.id);
	// Lunas sebelum pembukuan otomatis ada: tidak ada yang perlu dibalik
	if (!asal || (await jumlahJurnal('ONLINE')) <= (await jumlahJurnal('ONLINE_BATAL'))) return;

	await pastikanPeriodeTerbuka(tx, ctx.unitId, todayStrWIB());
	const barang = await barangPesanan(tx, order);
	const total = Number(order.totalAmount || 0);
	const memo = `Batal pesanan online ${order.orderNumber}`;
	for (const b of barang) await ubahStok(tx, ctx, b, 1, memo);

	// Modal yang dibatalkan = modal yang dulu dicatat, bukan harga beli hari ini
	const [dicatat] = await tx
		.select({ modal: sql`COALESCE(SUM(${transaksi.hppTotal}), 0)` })
		.from(transaksi)
		.where(and(eq(transaksi.unitId, ctx.unitId), or(like(transaksi.keterangan, `Pesanan online ${order.orderNumber}: %`), eq(transaksi.keterangan, memo))));
	// qty negatif = pengembalian penjualan (lihat posRetur.js), bukan biaya usaha
	await tx.insert(transaksi).values({
		userId: ctx.userId, unitId: ctx.unitId, tanggal: nowWIB(), keterangan: memo,
		nominal: String(total), totalHarga: String(total), hppTotal: String(-Number(dicatat?.modal || 0)),
		kategoriTrx: 'KELUAR', metodeBayar: METODE, productId: null,
		qty: -barang.reduce((/** @type {number} */ s, /** @type {any} */ b) => s + b.qty, 0)
	});
	await tx.insert(riwayatAksi).values({ userId: ctx.userId, unitId: ctx.unitId, pesan: `${memo}: stok dan pembukuannya dikembalikan`, tipe: 'info', waktu: nowWIB() });

	const info = { ...ctx, referensi: order.orderNumber, memo, sourceId: order.id };
	await balikJurnal(tx, { ...info, nomor: `BTL-${order.orderNumber}`, sourceType: 'ONLINE_BATAL' }, asal, total);
	const jurnalModal = await ambilJurnal(tx, ctx.unitId, 'ONLINE_HPP', order.id);
	if (jurnalModal && jurnalModal.id > asal.id) {
		await balikHpp(tx, { ...info, nomor: `HPP-BTL-${order.orderNumber}`, sourceType: 'ONLINE_BATAL_HPP' }, jurnalModal, barang.map((/** @type {any} */ b) => ({ kunci: b.id, bagian: 1 })));
	}
}
