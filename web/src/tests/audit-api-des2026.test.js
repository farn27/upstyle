/**
 * Regresi hasil audit API Desember 2026: rentang tanggal WIB, nomor invoice, webhook bayar,
 * neraca API, ID bukan angka, dan hapus deal yang tidak ada.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'node:crypto';
import { rentangPeriodeWA } from '../lib/server/dateUtils.js';
import { generateInvoiceNumber } from '../lib/server/invoiceGenerator.js';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
process.env.DB_RELATIONAL_MODE ||= 'planetscale';
process.env.MIDTRANS_SERVER_KEY ||= 'kunci-tes';
const login = vi.hoisted(() => ({ userId: /** @type {number | null} */ (null), gagalAktif: false, hapus: /** @type {string[]} */ ([]) }));
vi.mock('$env/dynamic/private', () => ({ env: process.env }));
vi.mock('$lib/server/getUser', () => ({ getCurrentUserId: async () => login.userId }));
vi.mock('$lib/server/redis', () => ({ redis: { get: async () => null, set: async () => 'OK', del: async (/** @type {string} */ k) => { login.hapus.push(k); return 1; }, incr: async () => 1, expire: async () => 1, keys: async () => [] } }));
vi.mock('$lib/server/rateLimit', async (asli) => ({ .../** @type {any} */ (await asli()), checkRateLimit: async () => ({ allowed: true }) }));

describe('rentang tanggal laporan WA (WIB)', () => {
	it('hari, minggu (mulai Senin), bulan, dan pembandingnya', () => {
		expect(rentangPeriodeWA('hari_ini', '2026-01-01')).toEqual({ kini: { mulai: '2026-01-01', sebelum: '2026-01-02' }, lalu: { mulai: '2025-12-31', sebelum: '2026-01-01' } });
		expect(rentangPeriodeWA('kemarin', '2026-03-01').kini).toEqual({ mulai: '2026-02-28', sebelum: '2026-03-01' });
		// 2026-12-20 hari Minggu → minggu berjalan mulai Senin 14
		expect(rentangPeriodeWA('minggu_ini', '2026-12-20')).toEqual({ kini: { mulai: '2026-12-14', sebelum: '2026-12-21' }, lalu: { mulai: '2026-12-07', sebelum: '2026-12-14' } });
		expect(rentangPeriodeWA('bulan_ini', '2026-01-31')).toEqual({ kini: { mulai: '2026-01-01', sebelum: '2026-02-01' }, lalu: { mulai: '2025-12-01', sebelum: '2026-01-01' } });
	});
});

describe('nomor invoice', () => {
	it('mengikuti bulan transaksi, bukan bulan saat dicetak', () => {
		expect(generateInvoiceNumber('TRX', 7, '2025-03-09 10:00:00')).toBe('TRX-202503-0007');
		expect(generateInvoiceNumber('TRX', 7)).toMatch(/^TRX-\d{6}-0007$/);
	});
});

describe.skipIf(!TEST_DB)('audit API — database sungguhan', () => {
	/** @type {any} */ let db; /** @type {any} */ let s; /** @type {any} */ let eq;
	/** @type {Record<string, any>} */ const ids = {};
	const cookies = { get() {} };
	beforeAll(async () => {
		s = await import('../lib/server/schema.js');
		({ db } = await import('../lib/server/drizzle.js'));
		({ eq } = await import('drizzle-orm'));
		const { pastikanCoaStandar, catatTransaksi, pilihAkunDefault } = await import('../lib/server/catatTransaksi.js');
		const t = Date.now();
		const [u] = await db.insert(s.users).values({ username: `aud${t}`, email: `aud${t}@x.id`, role: 'free' });
		ids.user = login.userId = u.insertId;
		const [unit] = await db.insert(s.unitBisnis).values({ userId: ids.user, namaUnit: 'Audit', slug: `aud-${t}`, modalAwal: '0' });
		ids.unit = unit.insertId;
		await db.transaction(async (/** @type {any} */ tx) => {
			await pastikanCoaStandar(tx, ids.unit);
			const a = await pilihAkunDefault(tx, ids.unit, 'MASUK', 'TUNAI');
			await catatTransaksi(tx, { unitId: ids.unit, userId: ids.user, kategori: 'MASUK', nominal: 50000, keterangan: 'jual', coaId: a.coaId, kasCoaId: a.kasCoaId });
		});
	});
	afterAll(async () => {
		if (ids.unit) await db.delete(s.unitBisnis).where(eq(s.unitBisnis.id, ids.unit));
		if (ids.user) await db.delete(s.users).where(eq(s.users.id, ids.user));
		const { pool } = await import('../lib/server/drizzle.js');
		await pool?.end?.();
	});
	/** @param {string} q */
	const url = (q) => new URL(`http://x/?unitId=${ids.unit}&${q}`);

	it('laporan type=neraca berhasil dan seimbang (dulu selalu 500)', async () => {
		const api = await import('../routes/api/app/finance/laporan/+server.js');
		const r = await api.GET(/** @type {any} */ ({ url: url('type=neraca'), cookies, request: new Request('http://x/') }));
		expect(r.status).toBe(200);
		const { data } = await r.json();
		expect(data.totalAset).toBe(50000);
		expect(data.totalLiabilitas + data.totalEkuitas).toBe(data.totalAset);
		const salah = await api.GET(/** @type {any} */ ({ url: url('type=laba-rugi&start=abc&end=2026-01-01'), cookies, request: new Request('http://x/') }));
		expect(salah.status).toBe(400);
	});

	it('ID bukan angka → 404, dan deal yang tidak ada tidak dibalas "berhasil"', async () => {
		const dept = await import('../routes/api/app/hr/departments/+server.js');
		expect((await dept.DELETE(/** @type {any} */ ({ url: url('departmentId=abc'), cookies, request: new Request('http://x/') }))).status).toBe(404);
		const crm = await import('../routes/api/app/crm/+server.js');
		expect((await crm.DELETE(/** @type {any} */ ({ url: url('dealId=999999999'), cookies, request: new Request('http://x/') }))).status).toBe(404);
	});

	it('halaman detail kontak CRM terbuka dan aktivitas terbaru di atas (dulu selalu galat)', async () => {
		const [k] = await db.insert(s.crmContacts).values({ ownerId: ids.user, unitId: ids.unit, nama: 'Kontak Audit' });
		for (const [isi, tanggal] of [['lama', '2026-01-01 08:00:00'], ['baru', '2026-02-01 08:00:00']]) {
			await db.insert(s.crmActivities).values({ unitId: ids.unit, kontakId: k.insertId, ownerId: ids.user, tipe: 'WA', catatan: isi, tanggal });
		}
		const [unit] = await db.select({ slug: s.unitBisnis.slug }).from(s.unitBisnis).where(eq(s.unitBisnis.id, ids.unit));
		const { load } = await import('../routes/(app)/finance/[slug]/crm/kontak/[id]/+page.server.js');
		const d = /** @type {any} */ (await load(/** @type {any} */ ({ cookies, params: { slug: unit.slug, id: String(k.insertId) } })));
		expect(d.kontak.nama).toBe('Kontak Audit');
		expect(d.aktivitas.map((/** @type {any} */ a) => String(a.tanggal).slice(0, 10))).toEqual(['2026-02-01', '2026-01-01']);
	});

	it('webhook bayar: paket aktif & cache peran dihapus; galat database → 500 supaya dikirim ulang', async () => {
		const { POST } = await import('../routes/api/payment/webhook/+server.js');
		const kirim = () => {
			const isi = { order_id: `UPSTYLE-PRO-${ids.user}-1`, status_code: '200', gross_amount: '149000.00', transaction_status: 'settlement', fraud_status: 'accept' };
			const signature_key = crypto.createHash('sha512').update(isi.order_id + isi.status_code + isi.gross_amount + process.env.MIDTRANS_SERVER_KEY).digest('hex');
			return POST(/** @type {any} */ ({ request: new Request('http://x/', { method: 'POST', body: JSON.stringify({ ...isi, signature_key }) }) }));
		};
		const rusak = vi.spyOn(db, 'update').mockImplementation(() => { throw new Error('db mati'); });
		expect((await kirim()).status).toBe(500);
		rusak.mockRestore();
		expect((await kirim()).status).toBe(200);
		const [u] = await db.select({ role: s.users.role }).from(s.users).where(eq(s.users.id, ids.user));
		expect(u.role).toBe('pro');
		expect(login.hapus).toContain(`hooks_user:${ids.user}`);
	});
});
