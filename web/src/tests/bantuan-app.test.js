/**
 * Pusat Bantuan (app): konten FAQ/panduan/kendala satu sumber dengan halaman web, tiket & ulasan tervalidasi.
 */
import { describe, it, expect, vi } from 'vitest';

const login = vi.hoisted(() => ({ userId: /** @type {number | null} */ (1) }));
vi.mock('$env/dynamic/private', () => ({ env: { SUPPORT_EMAIL: '' } }));
vi.mock('$lib/server/getUser', () => ({ getCurrentUserId: async () => login.userId }));
vi.mock('$lib/server/drizzle', () => ({ db: { query: { users: { findFirst: async () => null } }, insert: () => ({ values: () => Promise.resolve() }) } }));

const mk = (method, body, qs = '') => ({
	request: new Request('http://x/' + qs, { method, body: body ? JSON.stringify(body) : undefined, headers: { 'content-type': 'application/json' } }),
	cookies: { get() {} },
	url: new URL('http://x/' + qs)
});

describe('Pusat Bantuan app', () => {
	it('GET mengembalikan FAQ, kategori, panduan, dan kendala dari konten yang sama dengan web', async () => {
		const api = await import('../routes/api/app/help/+server.js');
		const konten = await import('../lib/bantuanKonten.js');
		const r = await api.GET(mk('GET', null));
		const j = await r.json();
		expect(j.success).toBe(true);
		expect(j.data.total).toBe(konten.FAQS.length);
		expect(j.data.items[0]).toMatchObject({ id: 1, q: konten.FAQS[0].q, category: konten.FAQS[0].cat });
		expect(j.data.kategori.map((k) => k.id)).toEqual(Object.keys(konten.KATEGORI_FAQ));
		expect(j.data.panduan.length).toBe(konten.PANDUAN.length);
		expect(j.data.panduan[0].steps.length).toBeGreaterThan(0);
		expect(j.data.troubleshoot.map((t) => t.id).sort()).toEqual(Object.keys(konten.TROUBLESHOOT).sort());
		expect(j.data.troubleshoot[0].masalah[0]).toHaveProperty('solution');
	});

	it('filter kategori & pencarian', async () => {
		const api = await import('../routes/api/app/help/+server.js');
		const konten = await import('../lib/bantuanKonten.js');
		const cat = konten.FAQS[0].cat;
		const j1 = await (await api.GET(mk('GET', null, `?category=${cat}`))).json();
		expect(j1.data.items.every((i) => i.category === cat)).toBe(true);
		const j2 = await (await api.GET(mk('GET', null, '?q=zzzz-tidak-ada'))).json();
		expect(j2.data.total).toBe(0);
	});

	it('review: rating wajib 1-5; tiket: wajib judul+isi dan butuh SUPPORT_EMAIL', async () => {
		const api = await import('../routes/api/app/help/+server.js');
		expect((await api.POST(mk('POST', { action: 'review', rating: 9 }))).status).toBe(422);
		expect((await api.POST(mk('POST', { action: 'ticket', title: '', description: '' }))).status).toBe(422);
		expect((await api.POST(mk('POST', { action: 'ticket', title: 'Halo', description: 'Isi' }))).status).toBe(503);
	});

	it('tanpa login → 401', async () => {
		const api = await import('../routes/api/app/help/+server.js');
		login.userId = null;
		expect((await api.GET(mk('GET', null))).status).toBe(401);
		login.userId = 1;
	});

	it('konten rapi: kategori terisi, pertanyaan unik, tidak ada jawaban kosong', async () => {
		const k = await import('../lib/bantuanKonten.js');
		for (const id of Object.keys(k.KATEGORI_FAQ)) expect(k.FAQS.filter((f) => f.cat === id).length, id).toBeGreaterThan(2);
		expect(new Set(k.FAQS.map((f) => f.q)).size).toBe(k.FAQS.length);
		expect(k.FAQS.filter((f) => f.a.length < 40 || /undefined|\[object/.test(f.a))).toEqual([]);
		expect(Object.keys(k.KATEGORI_KENDALA)).toEqual(Object.keys(k.TROUBLESHOOT));
	});

	it('angka batas di FAQ sama dengan yang dijalankan server', async () => {
		const { FAQS } = await import('../lib/bantuanKonten.js');
		const { getPlanLimits, batasAsistenHalaman, batasMediaAI } = await import('../lib/server/planLimits.js');
		const { LOGIN_LIMIT, AI_LIMIT_MENIT, AI_LIMIT_HARI } = await import('../lib/server/rateLimit.js');
		const { PLAN_PRICES } = await import('../lib/server/payment.js');
		const jawab = (/** @type {string} */ awal) => FAQS.find((f) => f.q.startsWith(awal))?.a || '';
		const paket = jawab('Apa saja paket');
		for (const p of ['free', 'pro']) expect(paket).toContain(`${getPlanLimits(p).unitLimit} unit bisnis, ${getPlanLimits(p).storageLimitGB} GB`);
		for (const p of ['pro', 'enterprise']) expect(paket).toContain(`Rp ${PLAN_PRICES[p].amount.toLocaleString('id-ID')} per bulan`);
		const f = batasAsistenHalaman('free'), pro = batasAsistenHalaman('pro'), ent = batasAsistenHalaman('enterprise');
		expect(jawab('Berapa kali AI landing')).toContain(`${f.buat} kali membuat halaman dan ${f.ubah} kali mengubah. Pro: ${pro.buat} dan ${pro.ubah}. Enterprise: ${ent.buat} dan ${ent.ubah}`);
		const m = ['free', 'pro', 'enterprise'].map((p) => batasMediaAI(p)); expect(jawab('Berapa kali foto dan video AI')).toContain(`Free: ${m[0].foto} foto dan ${m[0].video} video. Pro: ${m[1].foto} foto dan ${m[1].video} video. Enterprise: ${m[2].foto} foto dan ${m[2].video} video`);
		expect(jawab('Kenapa AI menolak')).toContain(`${AI_LIMIT_MENIT.limit} permintaan per menit dan ${AI_LIMIT_HARI.limit} per hari`);
		expect(jawab('Muncul "Terlalu banyak')).toContain(`${LOGIN_LIMIT.limit} kali per ${LOGIN_LIMIT.windowSec / 60} menit`);
	});

	it('tidak ada tautan mati di seluruh web (menu, tombol, notifikasi)', async () => {
		const berkas = import.meta.glob(['../**/*.svelte', '../**/*.js', '!../tests/**', '!../lib/landing/**'], { query: '?raw', import: 'default', eager: true });
		const rute = Object.keys(berkas).filter((p) => /\+(page\.svelte|page\.server\.js|server\.js)$/.test(p))
			.map((p) => p.replace('../routes/', '').replace(/\([^)]+\)\//g, '').replace(/\/?\+.*$/, '').split('/'));
		// § = bagian dinamis; hanya boleh jatuh ke segmen [param], segmen tetap harus sama persis
		const ada = (/** @type {string[]} */ b) => rute.some((r) =>
			(r.length === b.length && r.every((x, i) => (b[i].includes('§') ? x.startsWith('[') : x === b[i]))) ||
			(r.at(-1)?.startsWith('[...') && r.slice(0, -1).every((x, i) => x === b[i])));
		const tak_dipakai = /components\/(SalesSubNav|MarketingSubNav|Role\w+)\.svelte$/;
		const mati = [];
		for (const [f, isi] of Object.entries(berkas)) {
			if (tak_dipakai.test(f) || f.endsWith('shopeeApi.js')) continue;
			for (const m of /** @type {string} */ (isi).matchAll(/(?:href|path|link|goto|redirect|location\.href)\s*(?:=\s*\{?|:\s*|\(\s*(?:30\d,\s*)?|:\s*unit\()\s*(["'`])(\/[^"'`\s]*)\1/g)) {
				const u = m[2].replace(/\$?\{[^}]*\}/g, '§').split(/[?#]/)[0];
				if (u === '/' || u.startsWith('//') || u === '/auth/callback' || /\.\w{2,5}$/.test(u)) continue;
				if (!ada(u.replace(/^\/|\/$/g, '').split('/'))) mati.push(`${f}: ${u}`);
			}
		}
		expect(mati).toEqual([]);
	});
});
