/**
 * Halaman web /ecommerce/<slug>/{sales,marketing,layanan}/… : dulu tidak bisa dibuka (404), jadi aksinya belum pernah teruji.
 * Dijaga di sini: aksi benar-benar menyimpan, dan id milik unit lain ditolak.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;

const login = vi.hoisted(() => ({ userId: /** @type {number | null} */ (null) }));
vi.mock('$env/dynamic/private', () => ({ env: process.env }));
vi.mock('$lib/server/getUser', () => ({ getCurrentUserId: async () => login.userId }));
vi.mock('$lib/server/redis', () => ({ redis: { get: async () => null, set: async () => 'OK', del: async () => 0, keys: async () => [], incr: async () => 1, expire: async () => 1 } }));
vi.mock('$lib/server/pusher', () => ({ triggerEvent: async () => {}, pusherServer: { trigger: async () => {} } }));
// Inngest mati: aksi yang datanya sudah tersimpan tidak boleh ikut gagal atau menggantung
vi.mock('$lib/server/inngest', () => ({ inngest: { send: async () => { throw new Error('fetch failed'); } } }));

describe.skipIf(!TEST_DB)('halaman penjualan, pemasaran, dan layanan di web', () => {
	/** @type {any} */ let db; /** @type {any} */ let s; /** @type {any} */ let eq;
	/** @type {Record<string, any>} */ const id = {};
	const cookies = { get: () => 'x' };

	const aksi = async (/** @type {any} */ modul, /** @type {string} */ nama, /** @type {Record<string, any>} */ isi) => {
		const f = new FormData();
		for (const [k, v] of Object.entries(isi)) f.set(k, String(v));
		return modul.actions[nama]({ request: new Request('http://x', { method: 'POST', body: f }), params: { slug: id.slugA }, cookies });
	};
	const muat = (/** @type {any} */ modul, q = '') => modul.load({ params: { slug: id.slugA }, cookies, depends: () => {}, url: new URL('http://x/' + q) });

	/** Kueri relasional bertingkat butuh MySQL 8 (produksi); MariaDB lokal tidak mendukungnya. */
	const lateral = async () => {
		const [[r]] = await db.execute('select version() v');
		return !/maria/i.test(r.v);
	};

	beforeAll(async () => {
		s = await import('../lib/server/schema.js');
		({ db } = await import('../lib/server/drizzle.js'));
		({ eq } = await import('drizzle-orm'));
		const t = Date.now();
		for (const x of ['A', 'B']) {
			const [u] = await db.insert(s.users).values({ username: `ecw${x}${t}`, email: `ecw${x}${t}@contoh.id`.toLowerCase() });
			id['user' + x] = u.insertId;
			id['slug' + x] = `ecw-${x}-${t}`.toLowerCase();
			const [n] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: x, slug: id['slug' + x], modalAwal: '0' });
			id['unit' + x] = n.insertId;
			const [k] = await db.insert(s.crmContacts).values({ ownerId: u.insertId, unitId: n.insertId, nama: `Kontak ${x}` });
			id['kontak' + x] = k.insertId;
			const [k2] = await db.insert(s.supportTickets).values({ unitId: n.insertId, ticketNumber: `T-${x}-${t}`, subject: `Tiket ${x}`, priority: 'LOW', status: 'OPEN' });
			id['tiket' + x] = k2.insertId;
			id['produk' + x] = `ECW-${x}-${t}`;
			await db.insert(s.products).values({ id: id['produk' + x], slug: `ecw-p${x}-${t}`.toLowerCase(), nama: 'Gelas', userId: u.insertId, unitId: n.insertId, hargaBeli: '1', hargaJual: '2', stok: 5 });
		}
		login.userId = id.userA;
	});

	afterAll(async () => {
		for (const x of ['A', 'B']) {
			if (id['unit' + x]) await db.delete(s.unitBisnis).where(eq(s.unitBisnis.id, id['unit' + x]));
			if (id['user' + x]) await db.delete(s.users).where(eq(s.users.id, id['user' + x]));
		}
		const { pool } = await import('../lib/server/drizzle.js');
		await pool?.end?.();
	});

	it('tiket: buat, balas, dan selesaikan; seluruh percakapan tampil berurutan', async () => {
		const m = await import('../routes/(app)/ecommerce/[slug]/layanan/tickets/+page.server.js');
		expect(await aksi(m, 'create', { subject: 'Kopi dingin', priority: 'HIGH', customer_id: id.kontakA })).toEqual({ success: true });
		for (const p of ['pertama', 'kedua']) expect(await aksi(m, 'addMessage', { ticket_id: id.tiketA, message: p })).toEqual({ success: true });
		expect(await aksi(m, 'updateStatus', { ticket_id: id.tiketA, status: 'RESOLVED' })).toEqual({ success: true });
		const [tiket] = await db.select().from(s.supportTickets).where(eq(s.supportTickets.id, id.tiketA));
		expect(tiket.status).toBe('RESOLVED');
		expect(tiket.lastResponseAt).toBeTruthy();
		if (await lateral()) {
			const { tickets } = await muat(m);
			expect(tickets.find((/** @type {any} */ x) => x.id === id.tiketA).messages.map((/** @type {any} */ x) => x.message)).toEqual(['pertama', 'kedua']);
		}
	});

	it('tiket: tidak bisa membalas tiket atau memakai kontak milik unit lain', async () => {
		const m = await import('../routes/(app)/ecommerce/[slug]/layanan/tickets/+page.server.js');
		expect((await aksi(m, 'addMessage', { ticket_id: id.tiketB, message: 'susupan' })).status).toBe(404);
		expect(await db.select().from(s.supportTicketMessages).where(eq(s.supportTicketMessages.ticketId, id.tiketB))).toEqual([]);
		expect((await aksi(m, 'create', { subject: 'x', customer_id: id.kontakB })).status).toBe(400);
	});

	it('penawaran: total dihitung server, lalu menjadi sales order tepat satu kali', async () => {
		const m = await import('../routes/(app)/ecommerce/[slug]/sales/quotation/+page.server.js');
		const items = JSON.stringify([{ product_id: id.produkA, product_name: 'Gelas', qty: 3, price: 1000, total: 1 }]);
		expect((await aksi(m, 'create', { customer_id: id.kontakA, valid_until: '2027-01-31', items_json: items })).success).toBe(true);
		const [q] = await db.select().from(s.quotations).where(eq(s.quotations.unitId, id.unitA));
		expect(Number(q.totalAmount)).toBe(3000);
		expect((await aksi(m, 'convertToOrder', { quotation_id: q.id })).status).toBe(400); // belum diterima pelanggan
		await aksi(m, 'updateStatus', { quotation_id: q.id, status: 'ACCEPTED' });
		const hasil = await Promise.all([1, 2].map(() => aksi(m, 'convertToOrder', { quotation_id: q.id })));
		expect(hasil.filter((r) => r.success).length).toBe(1);
		const so = await db.select().from(s.salesOrders).where(eq(s.salesOrders.unitId, id.unitA));
		expect(so.length).toBe(1);
		const o = await import('../routes/(app)/ecommerce/[slug]/sales/order/+page.server.js');
		expect(await aksi(o, 'updateStatus', { order_id: so[0].id, status: 'PROCESSING' })).toEqual({ success: true });
		expect((await aksi(o, 'updateStatus', { order_id: so[0].id, status: 'NGAWUR' })).status).toBe(400);
	});

	it('penawaran: menolak kontak/produk unit lain dan angka tidak masuk akal', async () => {
		const m = await import('../routes/(app)/ecommerce/[slug]/sales/quotation/+page.server.js');
		const satu = (/** @type {any} */ x) => JSON.stringify([{ product_id: id.produkA, product_name: 'G', qty: 1, price: 1, ...x }]);
		expect((await aksi(m, 'create', { customer_id: id.kontakB, items_json: satu({}) })).status).toBe(400);
		expect((await aksi(m, 'create', { items_json: satu({ product_id: id.produkB }) })).status).toBe(400);
		expect((await aksi(m, 'create', { items_json: satu({ qty: -1 }) })).status).toBe(400);
		expect((await aksi(m, 'create', { items_json: 'bukan json' })).status).toBe(400);
	});

	it('pipeline: deal tersimpan, kontak unit lain ditolak', async () => {
		const m = await import('../routes/(app)/ecommerce/[slug]/sales/pipeline/+page.server.js');
		expect((await aksi(m, 'createDeal', { nama_deal: 'Katering', nilai: 5000, kontak_id: id.kontakA })).success).toBe(true);
		expect((await aksi(m, 'createDeal', { nama_deal: 'x', nilai: 1, kontak_id: id.kontakB })).status).toBe(400);
	});

	it('leads: transfer ke CRM membuat kontak dan deal, sekali saja', async () => {
		const [lp] = await db.insert(s.landingPages).values({ unitId: id.unitA, title: 'Promo', pageSlug: `promo-${id.unitA}`, contentJson: '[]' });
		const [ld] = await db.insert(s.marketingLeads).values({ landingPageId: lp.insertId, firstName: 'Calon', phone: '0812' });
		const m = await import('../routes/(app)/ecommerce/[slug]/marketing/leads/+page.server.js');
		expect(await aksi(m, 'transferToCrm', { lead_id: ld.insertId })).toEqual({ success: true });
		expect((await aksi(m, 'transferToCrm', { lead_id: ld.insertId })).status).toBe(400);
		const deal = await db.select().from(s.crmDeals).where(eq(s.crmDeals.unitId, id.unitA));
		expect(deal.some((/** @type {any} */ d) => JSON.stringify(d).includes('Calon'))).toBe(true);
	});

	it('voucher: diskon di luar batas ditolak', async () => {
		const m = await import('../routes/(app)/ecommerce/[slug]/marketing/voucher/+page.server.js');
		const v = (/** @type {number} */ n) => aksi(m, 'create', { code: `ECW${n}${id.unitA}`, discount_type: 'PERCENTAGE', discount_value: n, valid_from: '2026-12-01', valid_until: '2027-01-31' });
		expect((await v(150)).status).toBe(400);
		expect((await v(-5)).status).toBe(400);
		expect((await v(10)).success).toBe(true);
	});
});
