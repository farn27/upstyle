import { describe, expect, it } from 'vitest';
import { namaKategori, polaKartu, urutkanUnit } from '$lib/kategoriUnit';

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

	it('memberi nama jenis usaha yang enak dibaca', () => {
		expect(namaKategori('FNB_COFFEE')).toBe('Kedai kopi');
		expect(namaKategori('Toko Bunga')).toBe('Toko Bunga');
		expect(namaKategori(null)).toBe('');
	});

	it('memberi pola yang tetap untuk satu unit dan berbeda antarunit', () => {
		expect(polaKartu(7)).toEqual(polaKartu(7));
		expect(new Set(Array.from({ length: 30 }, (_, i) => polaKartu(i + 1).garis + polaKartu(i + 1).warna)).size).toBe(30);
	});
});
