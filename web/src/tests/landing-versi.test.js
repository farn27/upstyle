/** Riwayat versi dan blok simpanan editor landing page (disimpan di Redis). Bagian database butuh TEST_DATABASE_URL. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
vi.mock('$env/dynamic/private', () => ({ env: process.env }));

const { hash, kunci } = vi.hoisted(() => ({ hash: /** @type {Record<string, Record<string, any>>} */ ({}), kunci: new Set() }));
vi.mock('$lib/server/redis', () => ({ redis: {
	set: async (/** @type {string} */ k, /** @type {any} */ _, /** @type {any} */ o) => (o?.nx && kunci.has(k) ? null : (kunci.add(k), 'OK')),
	hset: async (/** @type {string} */ k, /** @type {any} */ v) => { Object.assign((hash[k] ??= {}), v); return 1; },
	hget: async (/** @type {string} */ k, /** @type {string} */ f) => hash[k]?.[f] ?? null,
	hgetall: async (/** @type {string} */ k) => hash[k] ?? null, hkeys: async (/** @type {string} */ k) => Object.keys(hash[k] ?? {}),
	hlen: async (/** @type {string} */ k) => Object.keys(hash[k] ?? {}).length,
	hdel: async (/** @type {string} */ k, /** @type {string[]} */ ...f) => { for (const x of f) delete hash[k]?.[x]; return 1; },
	del: async (/** @type {string[]} */ ...k) => { for (const x of k) { delete hash[x]; kunci.delete(x); } return 1; }, expire: async () => 1, incr: async () => 1, get: async () => null
} }));

describe('Blok saya', () => {
	beforeEach(() => { for (const k of Object.keys(hash)) delete hash[k]; });
	it('disaring saat disimpan, terpisah per unit, bisa dihapus', async () => {
		const L = await import('../lib/server/landingPage.js');
		const b = await L.simpanBlok(1, 'Promo', { kolom: [{ isi: [{ jenis: 'judul', data: { html: 'Hai<script>x</script>' } }] }] });
		expect(JSON.stringify(await L.blokUnit(1))).not.toContain('script');
		expect((await L.blokUnit(1))[0].nama).toBe('Promo');
		expect(await L.blokUnit(2)).toEqual([]);
		await L.hapusBlok(2, b.id);
		expect(await L.blokUnit(1)).toHaveLength(1);
		await L.hapusBlok(1, b.id);
		expect(await L.blokUnit(1)).toEqual([]);
		await expect(L.simpanBlok(1, 'x', { asal: 1 })).rejects.toThrow(/tidak valid/);
	});
	it('jumlahnya dibatasi', async () => {
		const L = await import('../lib/server/landingPage.js');
		hash['lp:blok:9'] = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [String(i), '{}']));
		await expect(L.simpanBlok(9, 'x', { kolom: [] })).rejects.toThrow(/Paling banyak/);
	});
});

describe.skipIf(!TEST_DB)('Riwayat versi', () => {
	it('tercatat saat terbit, hanya untuk pemiliknya, dan ikut terhapus', async () => {
		const s = await import('../lib/server/schema.js');
		const { db } = await import('../lib/server/drizzle.js');
		const { eq } = await import('drizzle-orm');
		const L = await import('../lib/server/landingPage.js');
		const t = Date.now();
		const [u] = await db.insert(s.users).values({ username: `lv${t}`, email: `lv${t}@x.id`, role: 'enterprise' });
		const [n1] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: 'LV 1', slug: `lv1-${t}`, kategori: 'RETAIL_TOKO' });
		const [n2] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: 'LV 2', slug: `lv2-${t}`, kategori: 'RETAIL_TOKO' });
		try {
			const a = await L.buatHalaman(db, { unitId: n1.insertId, judul: `Versi ${t}`, template: 'promo', namaUnit: 'LV' });
			await L.simpanHalaman(db, n1.insertId, a.id, { aksi: 'terbit' });
			const v = await L.daftarVersi(db, n1.insertId, a.id);
			expect(v[0].jenis).toBe('terbit');
			expect((await L.isiVersi(db, n1.insertId, a.id, v[0].id)).bagian.length).toBeGreaterThan(3);
			await expect(L.daftarVersi(db, n2.insertId, a.id)).rejects.toMatchObject({ status: 404 });
			await expect(L.isiVersi(db, n2.insertId, a.id, v[0].id)).rejects.toMatchObject({ status: 404 });
			await expect(L.isiVersi(db, n1.insertId, a.id, '__proto__')).rejects.toMatchObject({ status: 404 });
			await L.hapusHalaman(db, n1.insertId, a.id);
			expect(hash[`lp:versi:${a.id}`]).toBeUndefined();
		} finally {
			await db.delete(s.unitBisnis).where(eq(s.unitBisnis.userId, u.insertId));
			await db.delete(s.users).where(eq(s.users.id, u.insertId));
		}
	});
});
