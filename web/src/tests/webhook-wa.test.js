/**
 * WhatsApp menyimpan transaksi TANPA kartu konfirmasi, jadi kalimat yang bukan transaksi tidak boleh tersimpan.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
process.env.DB_RELATIONAL_MODE ||= 'planetscale';
vi.mock('$env/dynamic/private', () => ({ env: { ...process.env, WA_WEBHOOK_SECRET: 'rahasia-uji' } }));
vi.mock('$lib/server/redis', () => ({ redis: null }));
vi.mock('$lib/server/rateLimit', async (asli) => ({ .../** @type {any} */ (await asli()), checkRateLimit: async () => ({ allowed: true }) }));
vi.mock('$lib/server/pusher', () => ({ triggerEvent: async () => {} }));
vi.mock('$lib/server/groq', async (asli) => ({ .../** @type {any} */ (await asli()), groqChatCompletion: async () => { throw new Error('model mati'); } }));

describe.skipIf(!TEST_DB)('webhook WhatsApp', () => {
	/** @type {any} */ let db; /** @type {any} */ let s; /** @type {any} */ let eq; /** @type {any} */ let POST;
	let userId = 0;
	let unitId = 0;

	const kirim = async (/** @type {string} */ message) => {
		const res = await POST({ request: new Request('http://uji/api/webhook-wa', { method: 'POST', headers: { 'content-type': 'application/json', 'x-webhook-secret': 'rahasia-uji' }, body: JSON.stringify({ message, userId, unitId }) }) });
		return { status: res.status, isi: await res.json() };
	};
	const semua = () => db.select().from(s.transaksi).where(eq(s.transaksi.unitId, unitId));

	beforeAll(async () => {
		s = await import('../lib/server/schema.js');
		({ db } = await import('../lib/server/drizzle.js'));
		({ eq } = await import('drizzle-orm'));
		({ POST } = await import('../routes/api/webhook-wa/+server.js'));
		const t = Date.now();
		const [u] = await db.insert(s.users).values({ username: `wa${t}`, email: `wa${t}@x.id`, role: 'enterprise' });
		userId = Number(u.insertId);
		const [n] = await db.insert(s.unitBisnis).values({ userId, namaUnit: 'Uji WA', slug: `wa${t}` });
		unitId = Number(n.insertId);
	});
	afterAll(async () => {
		if (!userId) return;
		await db.delete(s.transaksi).where(eq(s.transaksi.unitId, unitId));
		await db.delete(s.unitBisnis).where(eq(s.unitBisnis.id, unitId));
		await db.delete(s.users).where(eq(s.users.id, userId));
	});

	it('menolak yang bukan transaksi, tidak ada yang tersimpan', async () => {
		for (const t of ['besok beli gula 30rb', 'listrik belum bayar 58rb', 'bu siti ngutang 50rb', 'setor modal 1jt', 'transfer 100rb', 'untung 50rb itu bagus gak?', 'beli gula 50rb, parkir 5rb']) {
			const r = await kirim(t);
			expect(r.status, t).toBe(422);
		}
		expect(await semua()).toHaveLength(0);
	});

	it('mencatat transaksi dengan arah, nominal, dan tanggal yang benar', async () => {
		const { kalender } = await import('../lib/server/chatKonteks.js');
		expect((await kirim('kemarin beli gula 2kg 15rb/kg')).status).toBe(200);
		expect((await kirim('bu siti bayar utang 50rb')).status).toBe(200);
		const baris = await semua();
		expect(baris.map((/** @type {any} */ b) => [b.kategoriTrx, Number(b.nominal), String(b.tanggal).slice(0, 10)])).toEqual([
			['KELUAR', 30000, kalender().kemarin],
			['MASUK', 50000, kalender().hariIni]
		]);
	});
});
