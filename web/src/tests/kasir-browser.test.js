/** Kasir di browser biasa: antrean offline memakai IndexedDB dan tidak menandai transaksi milik akun lain. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

/** @type {any[]} */ let isi;
/** @type {any[]} */ let dibuang;
vi.mock('../lib/antreanBrowser.js', () => ({
	daftar: async () => structuredClone(isi),
	simpan: async (/** @type {any} */ t) => void isi.push({ ...t, galat: null }),
	selesai: async (/** @type {string} */ n, /** @type {boolean} */ buang) => { if (buang) dibuang.push(n); isi = isi.filter((t) => t.nomor !== n); },
	tandai: async (/** @type {string} */ n, /** @type {string} */ galat) => void Object.assign(isi.find((t) => t.nomor === n), { galat })
}));

describe('antrean kasir di browser', () => {
	beforeEach(() => { isi = []; dibuang = []; vi.stubGlobal('indexedDB', {}); });
	afterEach(() => vi.unstubAllGlobals());
	const t = (/** @type {number} */ i, slug = 'kedai') => ({ nomor: `ORD-179838830412${i}-ABCD`, slug, total: 5000, kiriman: { cart: [i] } });

	it('simpan, kirim dengan tanda offline, lalu hilang dari antrean', async () => {
		const { simpanOffline, kirimAntrean, antreanKasir } = await import('../lib/desktopKasir.js');
		await simpanOffline(t(1));
		expect(get(antreanKasir)).toHaveLength(1);
		/** @type {any[]} */ const kiriman = [];
		const h = await kirimAntrean({ ambil: /** @type {any} */ (async (/** @type {string} */ url, /** @type {any} */ o) => {
			kiriman.push([url, JSON.parse(o.body)]);
			return new Response(JSON.stringify({ orderNumber: t(1).nomor }));
		}) });
		expect(h).toEqual({ terkirim: 1, ditolak: 0 });
		expect(kiriman).toEqual([['/finance/kedai/pos', { cart: [1], order_number: t(1).nomor, offline: true }]]);
		expect(get(antreanKasir)).toEqual([]);
	});

	it('unit milik akun lain (404) menunggu tanpa ditandai dan tidak menahan yang lain', async () => {
		const { kirimAntrean } = await import('../lib/desktopKasir.js');
		isi = [{ ...t(1, 'unit-orang'), galat: null }, { ...t(2), galat: null }];
		const h = await kirimAntrean({ ambil: /** @type {any} */ (async (/** @type {string} */ url) => url.includes('unit-orang')
			? new Response(JSON.stringify({ error: 'Unit tidak ditemukan' }), { status: 404 })
			: new Response(JSON.stringify({ orderNumber: t(2).nomor }))) });
		expect(h).toEqual({ terkirim: 1, ditolak: 0 });
		expect(isi).toEqual([{ ...t(1, 'unit-orang'), galat: null }]);
	});

	it('ditolak server → alasannya disimpan; dibatalkan → dipindah, bukan dihapus', async () => {
		const { kirimAntrean, buangTransaksi } = await import('../lib/desktopKasir.js');
		isi = [{ ...t(3), galat: null }];
		await kirimAntrean({ ambil: /** @type {any} */ (async () => new Response(JSON.stringify({ error: 'Produk sudah dihapus' }), { status: 400 })) });
		expect(isi[0].galat).toBe('Produk sudah dihapus');
		await buangTransaksi(t(3).nomor);
		expect([isi, dibuang]).toEqual([[], [t(3).nomor]]);
	});
});
