import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { kirimanLintasSitus, tolakLintasSitus } from '$lib/server/cekAsal';
import config from '../../svelte.config.js';

const SITUS = 'https://toko.contoh';
/** Request tiruan: konstruktor Request di Node membuang beberapa header terlarang, jadi headernya dipasang sendiri. */
const minta = (/** @type {string} */ jalur, /** @type {Record<string, string>} */ header, method = 'POST') => /** @type {const} */ ([
	/** @type {any} */ ({ method, headers: new Headers(header) }),
	new URL(jalur, SITUS)
]);
const FORM = 'multipart/form-data; boundary=x';
const TOKEN = { authorization: 'Bearer abc123' };

describe('pemeriksaan asal kiriman formulir (CSRF)', () => {
	it('unggah foto dari aplikasi (token, tanpa Origin dan cookie) diterima', () => {
		for (const jalur of ['/api/uploads/product-image', '/api/chat/foto'])
			expect(kirimanLintasSitus(...minta(jalur, { 'content-type': FORM, ...TOKEN }))).toBe(false);
	});

	it('formulir dari situs sendiri diterima', () => {
		expect(kirimanLintasSitus(...minta('/auth/login', { 'content-type': FORM, origin: SITUS, cookie: 'session_id=a' }))).toBe(false);
	});

	it.each([
		['situs lain dengan cookie', '/finance/x?/hapus', { origin: 'https://jahat.contoh', cookie: 'session_id=a' }],
		['situs lain walau membawa token', '/api/uploads/product-image', { origin: 'https://jahat.contoh', ...TOKEN }],
		['Origin "null" (iframe terisolasi)', '/api/uploads/product-image', { origin: 'null', ...TOKEN }],
		['tanpa Origin dan tanpa token', '/api/uploads/product-image', {}],
		['tanpa Origin tetapi memakai cookie', '/api/uploads/product-image', { cookie: 'session_id=a' }],
		['token palsu untuk menumpang cookie', '/api/uploads/product-image', { cookie: 'session_id=a', ...TOKEN }],
		['token kosong', '/api/uploads/product-image', { authorization: 'Bearer ' }],
		['skema bukan Bearer', '/api/uploads/product-image', { authorization: 'Basic abc' }],
		['token di luar jalur API', '/finance/x?/hapus', TOKEN],
		['subdomain mirip', '/auth/login', { origin: 'https://toko.contoh.jahat.com', cookie: 'session_id=a' }],
		['http, bukan https', '/auth/login', { origin: 'http://toko.contoh', cookie: 'session_id=a' }]
	])('ditolak: %s', (_, jalur, header) => {
		for (const jenis of [FORM, 'application/x-www-form-urlencoded', 'text/plain', 'TEXT/PLAIN;charset=utf-8', 'application/x-sveltekit-formdata'])
			for (const metode of ['POST', 'PUT', 'PATCH', 'DELETE'])
				expect(kirimanLintasSitus(...minta(jalur, { 'content-type': jenis, ...header }, metode))).toBe(true);
	});

	it('JSON dan GET tidak disentuh, sama seperti aturan bawaan', () => {
		expect(kirimanLintasSitus(...minta('/api/x', { 'content-type': 'application/json' }))).toBe(false);
		expect(kirimanLintasSitus(...minta('/', { 'content-type': FORM }, 'GET'))).toBe(false);
	});

	it('penolakan berstatus 403, berbentuk JSON bila diminta', async () => {
		const teks = tolakLintasSitus(minta('/', {})[0]);
		expect([teks.status, await teks.text()]).toEqual([403, 'Cross-site POST form submissions are forbidden']);
		const isi = tolakLintasSitus(minta('/', { accept: 'application/json' })[0]);
		expect([isi.status, (await isi.json()).message]).toEqual([403, 'Cross-site POST form submissions are forbidden']);
	});

	it('pemeriksaan bawaan hanya boleh mati selama hooks memasang penggantinya di urutan pertama', () => {
		expect(config.kit?.csrf?.trustedOrigins).toEqual(['*']);
		const hooks = readFileSync('src/hooks.server.js', 'utf8');
		const awal = hooks.slice(hooks.indexOf('export async function handle('));
		expect(awal.indexOf('kirimanLintasSitus(event.request, event.url)')).toBeGreaterThan(0);
		expect(awal.indexOf('kirimanLintasSitus(')).toBeLessThan(awal.indexOf("event.cookies.get('session_id')"));
	});
	it('daftar jenis formulir sama dengan milik SvelteKit yang terpasang', () => {
		const kit = readFileSync('node_modules/@sveltejs/kit/src/utils/http.js', 'utf8');
		const daftar = kit.slice(kit.indexOf('export function is_form_content_type')).match(/is_content_type\(\s*request,([^)]*)\)/)?.[1] ?? '';
		expect(daftar.split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean)).toEqual(['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain', 'BINARY_FORM_CONTENT_TYPE']);
	});
});
