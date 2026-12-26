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
		for (const x of [s.transaksi, s.products]) await db.delete(x).where(eq(x.unitId, unitId));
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
		['stok paling sedikit', ['1. **Bubur Uji**']]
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
});
