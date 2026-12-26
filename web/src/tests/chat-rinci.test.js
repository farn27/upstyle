/**
 * Pertanyaan rinci (puncak, rata-rata, per jam, margin, daftar transaksi) dijawab dari basis data, bukan karangan model.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
process.env.DB_RELATIONAL_MODE ||= 'planetscale';
const H = vi.hoisted(() => ({ uid: 0 }));
vi.mock('$lib/server/getUser', () => ({ getCurrentUserId: async () => H.uid }));
vi.mock('$env/dynamic/private', () => ({ env: { ...process.env } }));
vi.mock('$lib/server/redis', () => ({ redis: null }));
vi.mock('$lib/server/groq', async (asli) => ({ .../** @type {any} */ (await asli()), groqChatCompletion: async () => { throw new Error('model mati'); } }));

describe.skipIf(!TEST_DB)('jawaban rinci', () => {
	/** @type {any} */
	let db;
	/** @type {any} */
	let s;
	/** @type {any} */
	let eq;
	/** @type {any} */
	let POST;
	/** @type {any} */
	let kal;
	let userId = 0, unitId = 0, slug = '';

	const tanya = async (/** @type {string} */ message) => {
		const res = await POST({ request: new Request('http://uji/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message, history: [], activeUnitSlug: slug }) }), cookies: { get: () => 'x' } });
		return res.json();
	};

	beforeAll(async () => {
		s = await import('../lib/server/schema.js');
		({ db } = await import('../lib/server/drizzle.js'));
		({ eq } = await import('drizzle-orm'));
		({ POST } = await import('../routes/api/chat/+server.js'));
		kal = (await import('../lib/server/chatKonteks.js')).kalender();
		const t = Date.now();
		slug = `rinci${t}`;
		const [u] = await db.insert(s.users).values({ username: slug, email: `${slug}@x.id`, role: 'enterprise' });
		userId = H.uid = Number(u.insertId);
		const [n] = await db.insert(s.unitBisnis).values({ userId, namaUnit: 'Uji Rinci', slug });
		unitId = Number(n.insertId);
		const trx = (/** @type {any} */ x) => ({ unitId, userId, kategoriTrx: 'MASUK', metodeBayar: 'TUNAI', keterangan: 'Penjualan', qty: 1, totalHarga: x.nominal, ...x });
		await db.insert(s.transaksi).values([
			trx({ nominal: 40000, tanggal: `${kal.kemarin} 09:10:00` }), trx({ nominal: 25000, tanggal: `${kal.kemarin} 09:40:00` }),
			trx({ nominal: 70000, tanggal: `${kal.kemarin} 12:00:00` }), trx({ nominal: 15000, kategoriTrx: 'KELUAR', keterangan: 'Beli gula', tanggal: `${kal.kemarin} 08:00:00` })
		]);
		await db.insert(s.products).values([
			{ id: `ra${t}`, slug: `ra-${t}`, userId, unitId, nama: 'Es Teh Uji', hargaBeli: '3000', hargaJual: '5000', stok: 10 },
			{ id: `rb${t}`, slug: `rb-${t}`, userId, unitId, nama: 'Bubur Uji', hargaBeli: '9000', hargaJual: '15000', stok: 2 }
		]);
	});
	afterAll(async () => {
		if (!userId) return;
		for (const x of [s.transaksi, s.products, s.chartOfAccounts]) await db.delete(x).where(eq(x.unitId, unitId));
		await db.delete(s.unitBisnis).where(eq(s.unitBisnis.id, unitId));
		await db.delete(s.users).where(eq(s.users.id, userId));
	});

	it.each([
		['omzet jam 9 kemarin', ['**Rp65.000** dari 2 transaksi']],
		['berapa transaksi kemarin', ['**4 transaksi**', '3 masuk, 1 keluar']],
		['transaksi keluar kemarin', ['**1 transaksi**', 'Beli gula']],
		['transaksi terbesar kemarin', ['Rp70.000']],
		['margin es teh uji', ['modal **Rp3.000**', 'untung **Rp2.000**']],
		['produk margin paling besar', ['1. **Bubur Uji**']],
		['harga di bawah 10rb', ['**1 produk**', 'Es Teh Uji']],
		['stok paling sedikit', ['1. **Bubur Uji**']],
		['kemarin dapat berapa', ['**Rp135.000**']],
		['kemarin keluar berapa', ['**Rp15.000**']],
		['omzet kemairn', ['**Rp135.000**']],
		['yang bayar qris kemarin berapa', ['Belum ada omzet QRIS']],
		['kemarin belanja apa aja', ['Beli gula']],
		['rekap kemarin', ['**Rp135.000**', '**Rp15.000**', 'Beli gula']],
		['es teh uji laku berapa kemarin', ['Es Teh Uji', 'belum ada penjualan']],
		['bubru uji laku berapa kemarin', ['Bubur Uji', 'belum ada penjualan']],
		['3 es teh uji berapa', ['**Rp15.000**']],
		['jam ramai kemarin', ['Jam ramai kemarin', '09.00–10.00']]
	])('%s', async (q, isi) => {
		const r = await tanya(q);
		expect(r.intent, r.reply).toMatch(/^instan:/);
		for (const x of isi) expect(r.reply).toContain(x);
	});

	it.each([
		['jual 2 es teh uji sama 1 bubur uji total 25rb', [10000, 15000]],
		['jual 2 es teh uji sama 1 bubur uji total 22rb', [22000]],
		['jual 2 es teh uji dan 1 bubur uji dibayar 50rb', [10000, 15000]],
		['jual 2 es teh uji, beli gula 20rb', [10000, 20000]],
		['jual es teh uji 0', []],
		['jual 1000 es teh uji', []],
		['kemarin jual bubur uji 2 total 30rb, hari ini es teh uji 3', []]
	])('kartu: %s', async (q, nominal) => {
		const r = await tanya(q);
		expect((r.transactionPreviews || []).map((/** @type {any} */ x) => Number(x.nominal)), r.reply).toEqual(nominal);
	});

	it.each([
		['jual 2 es teh uji 10rb, 1 bubur uji 15rb bayar qris', ['Masuk 10000 QRIS', 'Masuk 15000 QRIS']],
		['beli gula 20rb, teh 10rb via transfer', ['Keluar 20000 Transfer', 'Keluar 10000 Transfer']],
		['isi pulsa 20rb dibayar pakai gopay', ['Keluar 20000 QRIS']],
		['jual 8 es teh uji, total 40rb dibayar pakai gopay', ['Masuk 40000 QRIS']],
		['kak tadi beli gula 20rb', ['Keluar 20000 Tunai']],
		['halo kak, beli gula 20rb ya kak makasih 🙏', ['Keluar 20000 Tunai']],
		['beli gula 25rb nego 20rb', ['Keluar 20000 Tunai']],
		['jual 3 es teh uji harga satuan 6000', ['Masuk 18000 Tunai']],
		['jual 3 es teh uji masing masing 6000', ['Masuk 18000 Tunai']],
		['bawa es teh uji 20 laku 15 sisa 5', ['Masuk 75000 Tunai']],
		['beli gula 20-25rb', []],
		['beli gula antara 20rb sampai 25rb', []],
		['jual 3 es teh uji extra gula 1rb', []],
		['bayar listrik dan air masing2 100rb', []]
	])('kartu dan cara bayar: %s', async (q, harus) => {
		const r = await tanya(q);
		expect((r.transactionPreviews || []).map((/** @type {any} */ x) => `${x.kategori} ${x.nominal} ${x.metode}`), r.reply).toEqual(harus);
	});

	it('penjualan QRIS masuk ke akun bank, bukan Kas Tunai', async () => {
		const [tunai] = await db.insert(s.chartOfAccounts).values({ unitId, kodeAkun: '1-1001', namaAkun: 'Kas Tunai', tipeAkun: 'ASET_LANCAR' });
		const [bank] = await db.insert(s.chartOfAccounts).values({ unitId, kodeAkun: '1-1002', namaAkun: 'Bank BCA', tipeAkun: 'ASET_LANCAR' });
		const satu = await tanya('jual 3 es teh uji bayar qris');
		expect(satu.transactionPreviews[0].kas_coa_id).toBe(Number(bank.insertId));
		const tanpa = await tanya('jual 3 es teh uji');
		expect(tanpa.transactionPreviews[0].kas_coa_id).toBe(Number(tunai.insertId));
	});

	it('QRIS di Kasir ikut disebut, termasuk pembayaran campur', async () => {
		const [o1] = await db.insert(s.posOrders).values({ orderNumber: `${slug}-1`, unitId, createdBy: userId, subtotal: '40000', total: '40000', paymentMethod: 'QRIS', status: 'PAID', createdAt: `${kal.kemarin} 10:00:00` });
		const [o2] = await db.insert(s.posOrders).values({ orderNumber: `${slug}-2`, unitId, createdBy: userId, subtotal: '50000', total: '50000', paymentMethod: 'TUNAI', status: 'PAID', createdAt: `${kal.kemarin} 11:00:00` });
		await db.insert(s.posPayments).values([{ orderId: Number(o2.insertId), method: 'TUNAI', amount: '30000' }, { orderId: Number(o2.insertId), method: 'QRIS', amount: '20000' }]);
		const r = await tanya('yang bayar qris kemarin berapa');
		expect(r.reply).toContain('Di Kasir tercatat **Rp60.000** dari 2 pesanan QRIS');
		expect(r.reply).not.toContain('Belum ada omzet QRIS');
		for (const o of [o1, o2]) await db.delete(s.posOrders).where(eq(s.posOrders.id, Number(o.insertId)));
	});

	it('tadi malam = kemarin', async () => {
		expect((await tanya('semalam beli gula 20rb')).transactionPreviews[0].tanggal).toBe(kal.kemarin);
	});
});
