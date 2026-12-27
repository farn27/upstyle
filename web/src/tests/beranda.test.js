import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { gambarKategori, namaKategori, urutkanUnit } from '$lib/kategoriUnit';
import { ALL_BUSINESS_CATEGORIES } from '$lib/businessCategories';

const u = (/** @type {number} */ id, /** @type {number | null} */ cabangDari = null) => ({ id, nama: `U${id}`, cabangDari });

describe('beranda', () => {
	it('menaruh cabang di bawah induknya', () => {
		const hasil = urutkanUnit([u(5, 1), u(4), u(3, 1), u(1)]);
		expect(hasil.map((x) => x.id)).toEqual([4, 1, 5, 3]);
		expect(hasil.map((x) => x.induk)).toEqual(['', '', 'U1', 'U1']);
	});

	it('tidak menghilangkan unit bila induknya tidak ada, bertingkat, atau melingkar', () => {
		expect(urutkanUnit([u(3, 2), u(2, 1), u(1), u(9, 77)]).map((x) => x.id).sort()).toEqual([1, 2, 3, 9]);
		expect(urutkanUnit([u(1, 2), u(2, 1), u(6, 6)])).toHaveLength(3);
	});

	it('memberi nama yang enak dibaca dan gambar yang benar-benar ada', () => {
		expect(namaKategori('FNB_COFFEE')).toBe('Kedai kopi');
		expect(namaKategori('Toko Bunga')).toBe('Toko Bunga');
		expect(namaKategori(null)).toBe('');
		for (const k of [...ALL_BUSINESS_CATEGORIES.map((x) => x.value), 'Toko Bunga', null]) expect(existsSync(`static/beranda/${gambarKategori(k)}.webp`), String(k)).toBe(true);
	});
});
