/**
 * Kasir di aplikasi desktop: rumus layar offline sama dengan server, antrean tidak menghapus transaksi sebelum
 * server memastikan, dan kiriman ulang tidak tercatat dua kali.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { hitung } from '../../../desktop/dist/hitung.js';
import { hitungBiayaTambahan } from '../lib/posProfil.js';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
process.env.DB_RELATIONAL_MODE ||= 'planetscale';

const sesi = vi.hoisted(() => ({ userId: /** @type {number | null} */ (null) }));
vi.mock('$env/dynamic/private', () => ({ env: process.env }));
vi.mock('$lib/server/getUser', () => ({ getCurrentUserId: async () => sesi.userId }));
vi.mock('$lib/server/portalAuth', () => ({ getVerifiedStaffSession: async () => null }));
vi.mock('$lib/server/redis', () => ({ redis: { keys: async () => [], del: async () => 0, get: async () => null, set: async () => 'OK' } }));
vi.mock('$lib/server/pusher', () => ({ triggerEvent: async () => true, pusherServer: { trigger: async () => {} } }));

describe('rumus kasir offline = rumus server', () => {
	it('service, PB1, dan PPN untuk ribuan kombinasi', async () => {
		const { hitungPpn } = await import('../lib/server/pajak.js');
		let n = 0;
		for (const harga of [0, 1, 333, 4999, 12_500, 17_777, 1_234_567])
			for (const qty of [1, 3, 7])
				for (const servis of [0, 5, 7.5, 10])
					for (const hanyaDineIn of [true, false])
						for (const pajak of [0, 10, 11])
							for (const inklusif of [true, false])
								for (const jenis of ['DINE_IN', 'TAKEAWAY'])
									for (const ppn of [0, 11, 12]) {
										const p = { servis: { persen: servis, hanyaDineIn }, pajakResto: { aktif: pajak > 0, persen: pajak, inklusif } };
										const s = hitungBiayaTambahan(harga * qty, /** @type {any} */ (p), jenis);
										const total = pajak > 0 ? s.total : hitungPpn(s.total, ppn, 'EXCLUSIVE').total;
										const h = hitung([{ harga, qty }], { pengaturan: p, jenisPesanan: jenis, tarifPpn: ppn });
										expect([h.servis, h.pajak, h.total]).toEqual([s.servis, s.pajak, total]);
										n++;
									}
		expect(n).toBeGreaterThan(5000);
		expect(hitung([{ harga: 5000, qty: 2 }]).total).toBe(10_000);
	});
});

describe('antrean', () => {
	/** @type {any[]} */ let simpanan;
	const nomor = (/** @type {number} */ i) => `ORD-179838830412${i}-ABCD`;
	const balas = (/** @type {any} */ isi, status = 200) => new Response(typeof isi === 'string' ? isi : JSON.stringify(isi), { status });
	beforeEach(() => {
		simpanan = [1, 2, 3].map((i) => ({ nomor: nomor(i), slug: 'kedai', total: 5000, kiriman: { cart: [] }, galat: null }));
		vi.stubGlobal('window', {
			__TAURI_INTERNALS__: {
				invoke: async (/** @type {string} */ cmd, /** @type {any} */ a) => {
					if (cmd === 'antrean_daftar') return structuredClone(simpanan);
					if (cmd === 'antrean_selesai') simpanan = simpanan.filter((t) => t.nomor !== a.nomor);
					if (cmd === 'antrean_tandai') Object.assign(simpanan.find((t) => t.nomor === a.nomor), { galat: a.galat });
				}
			}
		});
	});
	afterEach(() => vi.unstubAllGlobals());

	it('dihapus hanya kalau server membalas nomor yang sama', async () => {
		const { kirimAntrean } = await import('../lib/desktopKasir.js');
		// halaman login / portal Wi-Fi: 200 tapi bukan jawaban checkout
		for (const palsu of ['<html>login</html>', {}, { success: true }, { orderNumber: 'lain' }]) {
			expect(await kirimAntrean({ ambil: async () => balas(palsu) })).toEqual({ terkirim: 0, ditolak: 0 });
			expect(simpanan).toHaveLength(3);
		}
		for (const status of [401, 500, 503]) await kirimAntrean({ ambil: async () => balas({ error: 'x' }, status) });
		await kirimAntrean({ ambil: async () => { throw new TypeError('offline'); } });
		expect(simpanan.map((t) => t.galat)).toEqual([null, null, null]);

		/** @type {any[]} */ const kiriman = [];
		const ambil = /** @type {any} */ (async (/** @type {string} */ url, /** @type {any} */ o) => { const b = JSON.parse(o.body); kiriman.push([url, b.offline]); return balas({ orderNumber: b.order_number }); });
		expect(await kirimAntrean({ ambil })).toEqual({ terkirim: 3, ditolak: 0 });
		expect(simpanan).toHaveLength(0);
		expect(kiriman).toEqual(Array(3).fill(['/finance/kedai/pos', true]));
	});

	it('yang ditolak tetap tersimpan beserta alasannya, dan tidak menghalangi yang lain', async () => {
		const { kirimAntrean } = await import('../lib/desktopKasir.js');
		const ambil = /** @type {any} */ (async (/** @type {any} */ _u, /** @type {any} */ o) => { const b = JSON.parse(o.body); return b.order_number === nomor(1) ? balas({ error: 'Uang kurang' }, 400) : balas({ orderNumber: b.order_number }); });
		expect(await kirimAntrean({ ambil })).toEqual({ terkirim: 2, ditolak: 1 });
		expect(simpanan).toMatchObject([{ nomor: nomor(1), galat: 'Uang kurang' }]);
		expect(await kirimAntrean({ ambil })).toEqual({ terkirim: 0, ditolak: 0 }); // tidak diulang terus-menerus
		expect((await kirimAntrean({ ambil, ulangiYangDitolak: true })).ditolak).toBe(1);
	});

	it('di browser biasa tidak melakukan apa-apa', async () => {
		vi.stubGlobal('window', {});
		const { bacaPrinter, kirimAntrean, nomorOrderBaru } = await import('../lib/desktopKasir.js');
		expect(await bacaPrinter()).toBeNull();
		expect(await kirimAntrean({ ambil: async () => { throw new Error('tidak boleh dipanggil'); } })).toEqual({ terkirim: 0, ditolak: 0 });
		expect(nomorOrderBaru()).toMatch(/^ORD-\d{13}-[A-Z0-9]{8}$/);
	});
});

describe.skipIf(!TEST_DB)('checkout dari desktop di server', () => {
	it('kiriman ulang tidak dobel, jam penjualan asli dipakai, stok kurang hanya boleh saat offline', async () => {
		const s = await import('../lib/server/schema.js');
		const { db } = await import('../lib/server/drizzle.js');
		const { eq } = await import('drizzle-orm');
		const { pastikanCoaStandar } = await import('../lib/server/catatTransaksi.js');
		const { POST } = await import('../routes/(app)/finance/[slug]/pos/+server.js');
		const t = Date.now();
		const [u] = await db.insert(s.users).values({ username: `dsk${t}`, email: `dsk${t}@x.id` });
		sesi.userId = u.insertId;
		const slug = `dsk-${t}`;
		const [a] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: 'Kasir Desktop', slug, modalAwal: '0' });
		await db.transaction((/** @type {any} */ tx) => pastikanCoaStandar(tx, a.insertId));
		const id = `DSK-${t}`;
		await db.insert(s.products).values({ id, slug: id.toLowerCase(), nama: 'Es Teh', userId: u.insertId, unitId: a.insertId, hargaJual: '5000', hargaBeli: '1000', stok: 3 });
		const bayar = async (/** @type {any} */ isi, qty = 1) => {
			const res = await POST(/** @type {any} */ ({
				request: new Request('http://x/', { method: 'POST', body: JSON.stringify({ cart: [{ id, qty }], payments: [{ method: 'TUNAI', amount: 5000 * qty }], customer_name: 'Ani', ...isi }) }),
				cookies: { get: () => undefined }, params: { slug }, locals: {}
			}));
			return { status: res.status, ...(await res.json()) };
		};
		const order = () => db.select().from(s.posOrders).where(eq(s.posOrders.unitId, a.insertId));

		const duaJamLalu = t - 2 * 36e5;
		const nomor = `ORD-${duaJamLalu}-ABCD2345`;
		const satu = await bayar({ order_number: nomor, offline: true });
		const dua = await bayar({ order_number: nomor, offline: true });
		expect(satu).toMatchObject({ status: 200, orderNumber: nomor, total: 5000 });
		expect(dua).toMatchObject({ status: 200, orderNumber: nomor, orderId: satu.orderId, total: 5000 });
		const bareng = `ORD-${t}-BARENG22`;
		const hasil = await Promise.all([1, 2, 3].map(() => bayar({ order_number: bareng })));
		expect(new Set(hasil.map((h) => h.orderId)).size).toBe(1);

		let semua = await order();
		expect(semua).toHaveLength(2);
		const [stok] = await db.select({ stok: s.products.stok }).from(s.products).where(eq(s.products.id, id));
		expect(stok.stok).toBe(1);
		const jam = new Date(duaJamLalu + 7 * 36e5).toISOString().slice(0, 13).replace('T', ' ');
		expect(String(semua.find((x) => x.orderNumber === nomor)?.createdAt).replace('T', ' ')).toContain(jam);

		expect((await bayar({ order_number: `ORD-${t}-STOK2222` }, 9)).status).toBe(409);
		expect((await bayar({ order_number: `ORD-${t}-STOK3333`, offline: true }, 9)).status).toBe(200);
		// Tanpa nomor desktop yang sah, `offline` diabaikan dan nomor dibuat server seperti biasa
		expect((await bayar({ order_number: "x' OR 1=1", offline: true }, 9)).status).toBe(409);
		semua = await order();
		expect(semua).toHaveLength(3);
	});
});
