/** SKU unik per unit usaha: akun lain boleh memakai SKU yang sama, dan satu SKU bentrok tidak menggagalkan yang lain. */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { pesanAman } from '../lib/server/pesanAman.js';
import { PESAN_SKU, skuBentrok } from '../lib/server/skuProduk.js';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
const login = vi.hoisted(() => ({ userId: /** @type {number | null} */ (null) }));
vi.mock('$env/dynamic/private', () => ({ env: process.env }));
vi.mock('$lib/server/getUser', () => ({ getCurrentUserId: async () => login.userId }));
vi.mock('$lib/server/redis', () => ({ redis: null }));

it('hanya bentrok pada index SKU yang dikenali', () => {
	const galat = (/** @type {string} */ kunci) => new Error('Failed query: insert into `products` (`sku`)', { cause: new Error(`Duplicate entry 'A' for key '${kunci}'`) });
	expect(['sku', 'products.sku', 'products.products_unit_sku', 'products.products_slug_unique'].map((k) => skuBentrok(galat(k)))).toEqual([true, true, true, false]);
	expect(pesanAman(galat('products.sku'))).toBe(PESAN_SKU);
	expect(pesanAman(galat('products.products_slug_unique'))).not.toBe(PESAN_SKU);
});

describe.skipIf(!TEST_DB)('di database', () => {
	/** @type {any} */ let db; /** @type {any} */ let s; /** @type {any} */ let orm; /** @type {any} */ let imporProduk;
	/** @type {{ user: number, unit: number }[]} */ const akun = [];
	const t = Date.now().toString(36);
	const produk = (/** @type {number} */ unit) => db.select().from(s.products).where(orm.eq(s.products.unitId, unit));

	beforeAll(async () => {
		s = await import('../lib/server/schema.js');
		orm = await import('drizzle-orm');
		({ db } = await import('../lib/server/drizzle.js'));
		({ imporProduk } = await import('../lib/server/imporEkspor.js'));
		for (const x of ['a', 'b']) {
			const [u] = await db.insert(s.users).values({ username: `sku${x}${t}`, email: `sku${x}${t}@contoh.id` });
			const [n] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: 'Toko', slug: `sku-${x}-${t}`, modalAwal: '0' });
			akun.push({ user: u.insertId, unit: n.insertId });
		}
	});
	afterAll(async () => {
		for (const a of akun) await db.delete(s.users).where(orm.eq(s.users.id, a.user));
	});

	it('dua akun boleh memakai SKU yang sama', async () => {
		for (const a of akun) expect((await imporProduk(db, { userId: a.user, unitId: a.unit, rows: [{ nama: `Kopi ${t}`, sku: `K-${t}` }] })).successRows).toBe(1);
	});

	it('SKU ganda di satu unit: hanya baris itu yang dilewati', async () => {
		const [a] = akun;
		const hasil = await imporProduk(db, { userId: a.user, unitId: a.unit, rows: [{ nama: 'Teh', sku: `T-${t}` }, { nama: 'Teh lagi', sku: `T-${t}` }, { nama: 'Susu' }] });
		expect(hasil).toMatchObject({ successRows: 2, failedRows: 1, errors: [`Baris 3: SKU T-${t} sudah dipakai produk lain`] });
		expect((await produk(a.unit)).map((/** @type {any} */ p) => p.nama)).toEqual(expect.arrayContaining(['Teh', 'Susu']));
	});

	it('template usaha memberi produk yang sama banyak untuk setiap akun', async () => {
		const { businessPlans } = await import('../lib/server/businessPlanSchema.js');
		const { POST } = await import('../routes/api/app/business-plan/apply/+server.js');
		const jumlah = [];
		for (const a of akun) {
			login.userId = a.user;
			const [p] = await db.insert(businessPlans).values({ userId: a.user, namaBisnis: `Kafe ${t}`, kategori: 'FNB_CAFE' });
			const awal = (await produk(a.unit)).length;
			const r = await POST(/** @type {any} */ ({ request: new Request('http://x', { method: 'POST', body: JSON.stringify({ planId: p.insertId, unitId: a.unit }) }), cookies: { get: () => undefined } }));
			expect(r.status).toBe(200);
			jumlah.push((await produk(a.unit)).length - awal);
		}
		expect(jumlah[0]).toBeGreaterThan(0);
		expect(jumlah[1]).toBe(jumlah[0]);
	});
});
