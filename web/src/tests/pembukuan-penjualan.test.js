/**
 * Regresi pembukuan penjualan: HPP di laba rugi, pembayaran campuran, retur (varian + dasbor + PPN), hapus baris
 * kasir, dan pesanan online. Bagian database hanya jalan bila TEST_DATABASE_URL diset.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;

vi.mock('$env/dynamic/private', () => ({ env: process.env }));
vi.mock('$lib/server/redis', () => ({ redis: null }));
vi.mock('$lib/server/pusher', () => ({ pusherServer: { trigger: async () => {} }, triggerEvent: async () => {} }));

describe('Pembagian uang', () => {
	it('kembalian diambil dari tunai, jumlahnya sama dengan total', async () => {
		const { bagiPembayaran } = await import('../lib/server/posCheckout.js');
		expect(bagiPembayaran([{ method: 'TUNAI', amount: 20000 }, { method: 'QRIS', amount: 30000 }], 50000)).toEqual([{ method: 'TUNAI', amount: 20000 }, { method: 'QRIS', amount: 30000 }]);
		expect(bagiPembayaran([{ method: 'QRIS', amount: 30000 }, { method: 'CASH', amount: 50000 }], 50000)).toEqual([{ method: 'QRIS', amount: 30000 }, { method: 'TUNAI', amount: 20000 }]);
		expect(bagiPembayaran([{ method: 'TUNAI', amount: 100000 }], 35000)).toEqual([{ method: 'TUNAI', amount: 35000 }]);
	});
	it('pembulatan tidak membuat jurnal timpang', async () => {
		const { bagiProporsional } = await import('../lib/server/jurnalOtomatis.js');
		const h = bagiProporsional([1, 1, 1], 100);
		expect(Math.round(h.reduce((a, b) => a + b, 0) * 100) / 100).toBe(100);
	});
	it('varian dikenali dari nama barang di order', async () => {
		const { varianDariNama } = await import('../lib/server/posRetur.js');
		const v = [{ id: '1', namaVariasi: 'Merah' }, { id: '2', namaVariasi: 'Tua - Merah' }];
		expect(varianDariNama(v, 'Kaos - Merah', 'Kaos')?.id).toBe('1');
		expect(varianDariNama(v, 'Kaos Lama - Tua - Merah', 'Kaos Baru')?.id).toBe('2');
		expect(varianDariNama(v, 'Kaos', 'Kaos')).toBeNull();
	});
});

describe.skipIf(!TEST_DB)('Pembukuan penjualan', () => {
	/** @type {any} */ let s; /** @type {any} */ let db; /** @type {any} */ let o;
	/** @type {any} */ let pos; /** @type {any} */ let retur; /** @type {any} */ let lap; /** @type {any} */ let hapus; /** @type {any} */ let peng; /** @type {any} */ let trx; /** @type {any} */ let online;
	let n = 0;
	const hari = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

	beforeAll(async () => {
		s = await import('../lib/server/schema.js');
		({ db } = await import('../lib/server/drizzle.js'));
		o = await import('drizzle-orm');
		pos = await import('../lib/server/posCheckout.js');
		retur = await import('../lib/server/posRetur.js');
		lap = await import('../lib/server/laporanKeuangan.js');
		hapus = await import('../lib/server/hapusTransaksi.js');
		peng = await import('../lib/server/pengadaan.js');
		trx = await import('../lib/server/catatTransaksi.js');
		online = await import('../lib/server/bukuPesananOnline.js');
	});

	/** Unit baru + satu produk. beli = jumlah yang dibeli lewat Pengadaan (masuk Persediaan). */
	async function toko({ stok = 0, beli = 0, modal = 6000, jual = 10000 } = {}) {
		const t = `${Date.now()}${n++}`;
		const [u] = await db.insert(s.users).values({ username: `bk${t}`, email: `bk${t}@x.id`, role: 'enterprise' });
		const [un] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: 'Buku', slug: `bk-${t}`, kategori: 'RETAIL_TOKO' });
		const ctx = { unitId: un.insertId, userId: u.insertId };
		await db.transaction((/** @type {any} */ tx) => trx.pastikanCoaStandar(tx, ctx.unitId));
		const id = `BK${t}`;
		await db.insert(s.products).values({ id, slug: `bk-${t}`, userId: ctx.userId, unitId: ctx.unitId, nama: 'Kaos', hargaBeli: String(modal), hargaJual: String(jual), stok });
		if (beli) {
			const [sup] = await db.insert(s.suppliers).values({ unitId: ctx.unitId, namaSupplier: 'Supplier' });
			const po = await peng.buatPO(db, ctx, { supplierId: sup.insertId, items: [{ productId: id, qty: beli, unitPrice: modal }] });
			const poId = Number(po?.poId ?? po?.id ?? po);
			const [item] = await db.select().from(s.purchaseOrderItems).where(o.eq(s.purchaseOrderItems.poId, poId));
			await peng.kirimPO(db, ctx, poId);
			await peng.terimaBarang(db, ctx, poId, { items: [{ itemId: item.id, qty: beli }] });
			await peng.buatTagihan(db, ctx, poId, { nomorFaktur: `F${t}`, tanggal: hari, jatuhTempo: hari, items: [{ itemId: item.id, qty: beli }] });
		}
		const unit = { id: ctx.unitId, slug: `bk-${t}`, userId: ctx.userId, kategori: 'RETAIL_TOKO', posFeatureOverride: null };
		return {
			...ctx, id,
			jual: (/** @type {any} */ input) => pos.prosesCheckoutPos(db, { unit, kasirPemilik: true, namaKasir: null }, { paymentMethod: 'TUNAI', ...input }),
			retur: async (/** @type {number} */ orderId, /** @type {number} */ qty) => {
				const [b] = await db.select().from(s.posOrderItems).where(o.eq(s.posOrderItems.orderId, orderId));
				return retur.prosesReturPos(db, { unitId: ctx.unitId, pemilikId: ctx.userId, handledBy: 'uji' }, { orderId, items: [{ orderItemId: b.id, qty }] });
			},
			stok: async () => (await db.select().from(s.products).where(o.eq(s.products.id, id)))[0].stok,
			laporan: () => lap.buatLaporanKeuangan({ id: ctx.unitId }, Number(hari.slice(0, 4)), 'all'),
			transaksi: () => db.select().from(s.transaksi).where(o.eq(s.transaksi.unitId, ctx.unitId)).orderBy(s.transaksi.id),
			/** saldo (debit − kredit) akun yang namanya cocok */
			saldo: async (/** @type {string} */ pola) => {
				const [r] = await db.select({ v: o.sql`COALESCE(SUM(${s.journalEntryLines.debit} - ${s.journalEntryLines.kredit}), 0)` }).from(s.journalEntryLines)
					.innerJoin(s.chartOfAccounts, o.eq(s.chartOfAccounts.id, s.journalEntryLines.coaId))
					.where(o.and(o.eq(s.chartOfAccounts.unitId, ctx.unitId), o.like(s.chartOfAccounts.namaAkun, pola)));
				return Number(r.v);
			}
		};
	}

	it('barang dari Pengadaan: HPP masuk laba rugi, Persediaan berkurang, retur membaliknya', async () => {
		const t = await toko({ beli: 10 });
		const { orderId } = await t.jual({ items: [{ productId: t.id, qty: 5 }] });
		let l = await t.laporan();
		expect(l.labaRugi).toMatchObject({ totalPendapatan: 50000, totalHpp: 30000, labaBersih: 20000 });
		expect(l.dashboard.summary.labaKotor).toBe(20000);
		expect(await t.saldo('Persediaan%')).toBe(30000);

		await t.retur(orderId, 2);
		l = await t.laporan();
		expect(l.labaRugi).toMatchObject({ totalPendapatan: 30000, totalHpp: 18000, labaBersih: 12000 });
		expect(l.dashboard.summary.labaKotor).toBe(12000);
		await t.retur(orderId, 3);
		l = await t.laporan();
		expect(l.labaRugi).toMatchObject({ totalPendapatan: 0, totalHpp: 0, labaBersih: 0 });
		expect(l.dashboard.summary).toMatchObject({ totalHpp: 0, labaKotor: 0 });
		expect(await t.saldo('Persediaan%')).toBe(60000);
		expect(await t.stok()).toBe(10);
	});

	it('belanja tidak lewat Pengadaan: HPP tidak dijurnal, jadi tidak terhitung dua kali', async () => {
		const t = await toko({ stok: 10 });
		await t.jual({ items: [{ productId: t.id, qty: 2 }] });
		expect((await t.laporan()).labaRugi).toMatchObject({ totalPendapatan: 20000, totalHpp: 0 });
		expect(await t.saldo('Persediaan%')).toBe(0);
	});

	it('HPP tidak pernah melebihi Persediaan yang tercatat', async () => {
		const t = await toko({ stok: 5, beli: 2 });
		await t.jual({ items: [{ productId: t.id, qty: 6 }] });
		expect(await t.saldo('Persediaan%')).toBe(0);
		expect((await t.laporan()).labaRugi.totalHpp).toBe(12000);
	});

	it('penjualan lewat form entri: HPP ikut dijurnal dan ikut terhapus', async () => {
		const t = await toko({ beli: 10 });
		const h = await db.transaction(async (/** @type {any} */ tx) => {
			const akun = await trx.pilihAkunDefault(tx, t.unitId, 'MASUK', 'KAS');
			return trx.catatTransaksi(tx, { unitId: t.unitId, userId: t.userId, kategori: 'MASUK', nominal: 30000, keterangan: 'Jual kaos', ...akun, productId: t.id, qty: 3 });
		});
		expect((await t.laporan()).labaRugi).toMatchObject({ totalPendapatan: 30000, totalHpp: 18000 });
		await db.transaction((/** @type {any} */ tx) => hapus.hapusTransaksi(tx, { unitId: t.unitId, trxId: h.trxId }));
		expect((await t.laporan()).labaRugi).toMatchObject({ totalPendapatan: 0, totalHpp: 0 });
		expect(await t.stok()).toBe(10);
	});

	it('pembayaran campuran masuk akun masing-masing; refund keluar dari akun yang sama', async () => {
		const t = await toko({ stok: 10 });
		const { orderId } = await t.jual({ items: [{ productId: t.id, qty: 5 }], payments: [{ method: 'TUNAI', amount: 25000 }, { method: 'QRIS', amount: 30000 }] });
		expect(await t.saldo('Kas Tunai')).toBe(20000);
		expect(await t.saldo('Bank%')).toBe(30000);
		await t.retur(orderId, 5);
		expect(await t.saldo('Kas Tunai')).toBe(0);
		expect(await t.saldo('Bank%')).toBe(0);
	});

	it('retur varian mengembalikan stok varian; modal varian dipakai', async () => {
		const t = await toko({ stok: 5 });
		const vid = `V${t.id}`;
		await db.insert(s.productVariants).values({ id: vid, productId: t.id, namaVariasi: 'Merah', hargaBeli: '7000', hargaJual: '12000', stok: 5 });
		const { orderId } = await t.jual({ items: [{ productId: t.id, variantId: vid, qty: 2 }] });
		expect(Number((await t.transaksi())[0].hppTotal)).toBe(14000);
		await t.retur(orderId, 2);
		const [v] = await db.select().from(s.productVariants).where(o.eq(s.productVariants.id, vid));
		expect(v.stok).toBe(5);
		expect(await t.stok()).toBe(5);
		expect((await t.laporan()).dashboard.summary.labaKotor).toBe(0);
	});

	it('PPN di luar harga ikut dikembalikan dan PPN Keluaran ikut nol', async () => {
		const t = await toko({ stok: 5 });
		await db.insert(s.taxRates).values({ unitId: t.unitId, namaPajak: 'PPN 11%', tipe: 'PPN', persentase: '11', isDefault: 1, isActive: 1 });
		const { orderId, total } = await t.jual({ items: [{ productId: t.id, qty: 1 }], kenaiPpn: true });
		expect(total).toBe(11100);
		expect((await t.retur(orderId, 1)).totalRefund).toBe(11100);
		expect(await t.saldo('PPN Keluaran')).toBe(0);
		expect((await t.laporan()).labaRugi.totalPendapatan).toBe(0);
	});

	it('baris kasir & refund tidak bisa dihapus dari Riwayat; catatan manual berawalan sama tetap bisa', async () => {
		const t = await toko({ stok: 10 });
		const { orderId } = await t.jual({ items: [{ productId: t.id, qty: 4 }] });
		const buang = (/** @type {number} */ trxId) => db.transaction((/** @type {any} */ tx) => hapus.hapusTransaksi(tx, { unitId: t.unitId, trxId }));
		await expect(buang((await t.transaksi())[0].id)).rejects.toThrow(/Retur/);
		expect(await t.stok()).toBe(6);
		await t.retur(orderId, 4);
		await expect(buang((await t.transaksi())[1].id)).rejects.toThrow(/retur kasir/);
		expect(await t.stok()).toBe(10);

		const manual = await db.transaction(async (/** @type {any} */ tx) => {
			const akun = await trx.pilihAkunDefault(tx, t.unitId, 'MASUK', 'KAS');
			return trx.catatTransaksi(tx, { unitId: t.unitId, userId: t.userId, kategori: 'MASUK', nominal: 1000, keterangan: 'Penjualan POS: catatan tangan', ...akun });
		});
		expect(await buang(manual.trxId)).toBeTruthy();
	});

	it('pesanan online: lunas dibukukan tepat sekali, batal membalik semuanya', async () => {
		const t = await toko({ beli: 10 });
		const nomor = `ECO-${t.id}`;
		const [p] = await db.insert(s.ecommerceOrders).values({ unitId: t.unitId, orderNumber: nomor, customerName: 'Pembeli', subtotal: '30000', discountAmount: '3000', totalAmount: '27000' });
		await db.insert(s.ecommerceOrderItems).values({ ecommerceOrderId: p.insertId, productId: t.id, qty: 3, price: '10000', total: '30000' });
		const ubah = (/** @type {any} */ x) => online.ubahStatusPesanan(db, t, p.insertId, x);

		// dua klik bersamaan tetap satu kali
		await Promise.all([ubah({ paymentStatus: 'PAID' }), ubah({ paymentStatus: 'PAID' })]);
		await ubah({ shippingStatus: 'SHIPPED' });
		expect(await t.stok()).toBe(7);
		let l = await t.laporan();
		expect(l.labaRugi).toMatchObject({ totalPendapatan: 27000, totalHpp: 18000, labaBersih: 9000 });
		expect(l.dashboard.summary).toMatchObject({ totalMasuk: 27000, labaKotor: 9000 });
		expect(await t.saldo('Bank%')).toBe(27000);
		await expect(db.transaction(async (/** @type {any} */ tx) => hapus.hapusTransaksi(tx, { unitId: t.unitId, trxId: (await t.transaksi())[0].id }))).rejects.toThrow(/pesanan online/);

		await ubah({ paymentStatus: 'FAILED' });
		await ubah({ paymentStatus: 'EXPIRED' });
		expect(await t.stok()).toBe(10);
		l = await t.laporan();
		expect(l.labaRugi).toMatchObject({ totalPendapatan: 0, totalHpp: 0 });
		expect(l.dashboard.summary.labaKotor).toBe(0);
		expect(await t.saldo('Persediaan%')).toBe(60000);
		await expect(db.transaction(async (/** @type {any} */ tx) => hapus.hapusTransaksi(tx, { unitId: t.unitId, trxId: (await t.transaksi())[1].id }))).rejects.toThrow(/pesanan online/);

		// dilunasi lagi lalu dibatalkan lagi: tetap kembali ke nol
		await ubah({ paymentStatus: 'PAID' });
		expect(await t.stok()).toBe(7);
		await ubah({ paymentStatus: 'FAILED' });
		expect(await t.stok()).toBe(10);
		expect((await t.laporan()).dashboard.summary.labaKotor).toBe(0);
	});

	it('pesanan online: stok kurang ditolak utuh; pesanan lunas lama tidak dibalik', async () => {
		const t = await toko({ stok: 2 });
		const buat = async (/** @type {string} */ status) => {
			const [p] = await db.insert(s.ecommerceOrders).values({ unitId: t.unitId, orderNumber: `ECO-${status}-${t.id}`, customerName: 'Pembeli', subtotal: '30000', totalAmount: '30000', paymentStatus: status });
			await db.insert(s.ecommerceOrderItems).values({ ecommerceOrderId: p.insertId, productId: t.id, qty: 3, price: '10000', total: '30000' });
			return p.insertId;
		};
		const baru = await buat('PENDING');
		await expect(online.ubahStatusPesanan(db, t, baru, { paymentStatus: 'PAID' })).rejects.toThrow(/tidak cukup/);
		const [row] = await db.select().from(s.ecommerceOrders).where(o.eq(s.ecommerceOrders.id, baru));
		expect(row.paymentStatus).toBe('PENDING');
		await online.ubahStatusPesanan(db, t, await buat('PAID'), { paymentStatus: 'FAILED' });
		expect(await t.stok()).toBe(2);
		expect(await t.transaksi()).toHaveLength(0);
		await expect(online.ubahStatusPesanan(db, { ...t, unitId: t.unitId + 999999 }, baru, { paymentStatus: 'PAID' })).rejects.toThrow(/tidak ditemukan/);
	});
});
