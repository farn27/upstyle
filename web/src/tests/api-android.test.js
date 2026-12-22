/**
 * Kontrak yang diandalkan aplikasi Android: penjualan offline tercatat sekali dengan jam aslinya,
 * keluar akun mencabut token di server, dan ubah judul landing page dari HP tidak menghapus desainnya.
 * Hanya jalan bila TEST_DATABASE_URL diset.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;

const palsu = vi.hoisted(() => ({ userId: /** @type {number | null} */ (null), isi: new Map() }));
vi.mock('$env/dynamic/private', () => ({ env: process.env }));
vi.mock('$lib/server/getUser', () => ({ getCurrentUserId: async () => palsu.userId }));
vi.mock('$lib/server/pusher', () => ({ triggerEvent: async () => true, pusherServer: { trigger: async () => {} } }));
vi.mock('$lib/server/redis', () => ({
	redis: {
		get: async (/** @type {string} */ k) => palsu.isi.get(k) ?? null, set: async (/** @type {string} */ k, /** @type {any} */ v) => { palsu.isi.set(k, v); return 'OK'; },
		del: async (/** @type {string[]} */ ...k) => { k.forEach((x) => palsu.isi.delete(x)); return k.length; },
		keys: async () => [], sadd: async () => 1, srem: async () => 1, expire: async () => 1, smembers: async () => [], incr: async () => 1
	}
}));

describe('waktuOrderOffline', () => {
	it('hanya untuk order yang benar-benar terlambat', async () => {
		const { waktuOrderOffline } = await import('../lib/server/posCheckout.js');
		const kini = 1797972769163, jam = 36e5;
		expect(waktuOrderOffline(`ORD-${kini - 5 * jam}-A1B2`, kini)?.getTime()).toBe(kini - 5 * jam);
		expect(waktuOrderOffline(`ORD-${kini - 5 * jam}`, kini)?.getTime()).toBe(kini - 5 * jam);
		for (const n of [`ORD-${kini - 1000}-A1B2`, `ORD-${kini + 5 * jam}`, `ORD-${kini - 40 * 24 * jam}`, 'POS-1', '', null]) expect(waktuOrderOffline(n, kini)).toBe(null);
	});
});

describe.skipIf(!TEST_DB)('API untuk aplikasi Android', () => {
	/** @type {any} */ let db; /** @type {any} */ let s; /** @type {any} */ let o;
	/** @type {Record<string, any>} */ const id = {};
	const minta = (/** @type {string} */ metode, /** @type {any} */ isi, /** @type {Record<string, string>} */ kepala = {}) => ({
		request: new Request('http://x/', { method: metode, body: JSON.stringify(isi), headers: { 'content-type': 'application/json', ...kepala } }),
		cookies: { get: () => undefined, delete: () => {} }, url: new URL('http://x/')
	});
	const jalan = async (/** @type {any} */ fn, /** @type {any} */ x) => { const r = await fn(x); return { st: r.status, j: await r.json() }; };

	beforeAll(async () => {
		s = await import('../lib/server/schema.js');
		({ db } = await import('../lib/server/drizzle.js'));
		o = await import('drizzle-orm');
		const { pastikanCoaStandar } = await import('../lib/server/catatTransaksi.js');
		const t = Date.now();
		const [u] = await db.insert(s.users).values({ username: `hp${t}`, email: `hp${t}@x.id`, role: 'enterprise' });
		id.user = palsu.userId = u.insertId;
		const [n] = await db.insert(s.unitBisnis).values({ userId: id.user, namaUnit: 'HP Uji', slug: `hp-${t}`, kategori: 'RETAIL_TOKO', modalAwal: '0' });
		id.unit = n.insertId; id.produk = `HP-${t}`;
		await db.transaction((/** @type {any} */ tx) => pastikanCoaStandar(tx, id.unit));
		await db.insert(s.products).values({ id: id.produk, slug: `hp-${t}`, nama: 'Kopi', userId: id.user, unitId: id.unit, hargaBeli: '3000', hargaJual: '10000', stok: 1 });
	});
	afterAll(async () => {
		if (id.unit) await db.delete(s.unitBisnis).where(o.eq(s.unitBisnis.id, id.unit));
		if (id.user) await db.delete(s.users).where(o.eq(s.users.id, id.user));
	});

	it('penjualan offline: tercatat sekali, jam asli, dikirim ulang tetap berhasil', async () => {
		const { POST } = await import('../routes/api/app/pos/+server.js');
		const lalu = Date.now() - 26 * 36e5;
		const isi = { action: 'checkout', order: { orderNumber: `ORD-${lalu}-UJ1A`, unitId: id.unit, paymentMethod: 'TUNAI', subtotal: 20000, total: 20000, amountPaid: 20000, items: [{ productId: id.produk, productName: 'Kopi', qty: 2, price: 10000 }] } };
		const a = await jalan(POST, minta('POST', isi)), b = await jalan(POST, minta('POST', isi));
		expect([a.j.success, b.j.success, b.st]).toEqual([true, true, 200]);
		expect(b.j.id).toBe(a.j.id);
		const order = await db.select().from(s.posOrders).where(o.eq(s.posOrders.unitId, id.unit));
		expect(order.length).toBe(1);
		const [{ selisih }] = (await db.execute(o.sql`SELECT ABS(TIMESTAMPDIFF(SECOND, t.tanggal, o.created_at)) selisih FROM transaksi t JOIN pos_orders o ON o.unit_id=t.unit_id WHERE t.unit_id=${id.unit}`))[0];
		expect(Number(selisih)).toBeLessThan(2);
		expect(Math.abs(new Date(order[0].createdAt).getTime() - lalu)).toBeLessThan(8 * 36e5);
		const [j] = await db.select().from(s.journalEntries).where(o.eq(s.journalEntries.unitId, id.unit));
		const tgl = j.tanggal instanceof Date ? j.tanggal.toISOString().slice(0, 10) : String(j.tanggal).slice(0, 10);
		expect(tgl).toBe(new Date(lalu + 7 * 36e5).toISOString().slice(0, 10));
		const [p] = await db.select().from(s.products).where(o.eq(s.products.id, id.produk));
		expect(Number(p.stok)).toBe(0); // terjual 2, stok 1: tetap dicatat, stok tidak minus
	});

	it('keluar akun mencabut token di server', async () => {
		const { createSession, getUserIdFromSession } = await import('../lib/server/session.js');
		const { POST } = await import('../routes/api/auth/logout/+server.js');
		const token = await createSession(id.user);
		expect(await getUserIdFromSession(token)).toBe(id.user);
		await jalan(POST, minta('POST', {}, { authorization: `Bearer ${token}` }));
		expect(await getUserIdFromSession(token)).toBe(null);
	});

	it('landing page: judul diubah dari HP, desain dan draf tetap utuh', async () => {
		const api = await import('../routes/api/app/landing-page/+server.js');
		const { dokTerbit, infoIsi } = await import('../lib/server/landingPage.js');
		const buat = await jalan(api.POST, minta('POST', { unitId: id.unit, title: 'Promo', pageSlug: 'promo-hp', templateId: 'promo', isActive: false }));
		const baca = async () => (await db.select().from(s.landingPages).where(o.eq(s.landingPages.id, buat.j.data.id)))[0];
		const awal = await baca(), n = dokTerbit(awal).bagian.length;
		expect(n).toBeGreaterThan(0);
		expect(Boolean(awal.isActive)).toBe(false);
		await db.update(s.landingPages).set({ contentJson: { ...dokTerbit(awal), draf: dokTerbit(awal), rev: 7 } }).where(o.eq(s.landingPages.id, awal.id));
		// kiriman aplikasi lama: judul baru + isi kosong
		for (const contentJson of [{}, { sections: 'hero' }, null]) {
			const r = await jalan(api.PUT, minta('PUT', { id: awal.id, unitId: id.unit, title: 'Promo Baru', templateId: 'leadgen', contentJson }));
			expect(r.j.success).toBe(true);
		}
		const akhir = await baca();
		expect([akhir.title, akhir.templateId, dokTerbit(akhir).bagian.length]).toEqual(['Promo Baru', 'promo', n]);
		expect(infoIsi(akhir)).toEqual({ adaDraf: true, rev: 7 });
	});
});
