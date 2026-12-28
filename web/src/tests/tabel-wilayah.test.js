/** Urut dan cari di DaftarPintar, serta penulisan alamat dari pilihan wilayah. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { ambilNilai, bandingkan, cocok } from '../lib/tabel.js';
import { gabungAlamat, namaProvinsi } from '../lib/wilayah.js';

describe('urut dan cari', () => {
	const urut = (/** @type {any[]} */ a) => [...a].sort(bandingkan);
	it('uang dari database berupa teks diurutkan sebagai angka', () => expect(urut(['9000.00', '14000.00', '500.50'])).toEqual(['500.50', '9000.00', '14000.00']));
	it('tanggal, kosong, dan nomor di dalam teks', () => {
		expect(urut(['2026-02-01', null, '2025-12-31', ''])).toEqual([null, '', '2025-12-31', '2026-02-01']);
		expect(urut([new Date(3), new Date(1)]).map(Number)).toEqual([1, 3]);
		expect(urut(['Meja 10', 'meja 2', 'Meja 1'])).toEqual(['Meja 1', 'meja 2', 'Meja 10']);
	});
	it('jalur bertingkat aman untuk data kosong', () => expect(ambilNilai({ contact: null }, 'contact.nama')).toBeUndefined());
	it('semua kata harus ada, urutan bebas, tidak peduli huruf besar', () => {
		const b = { nama: 'Budi Santoso', kontak: { hp: '0812' } };
		expect(cocok(b, 'santoso BUDI', ['nama'])).toBe(true);
		expect(cocok(b, 'budi 0812', ['nama', 'kontak.hp'])).toBe(true);
		expect(cocok(b, 'budi andi', ['nama'])).toBe(false);
	});
});

describe('alamat', () => {
	const w = { desa: 'Karyamulya', kec: 'Kesambi', kab: 'Kota Cirebon', provinsi: 'Jawa Barat' };
	it('jalan dipertahankan, wilayah lama diganti', () => {
		const a = gabungAlamat('Jl. Kota Baru No. 1, RT 02', w);
		expect(a).toBe('Jl. Kota Baru No. 1, RT 02, Kel/Desa Karyamulya, Kec. Kesambi, Kota Cirebon, Jawa Barat');
		expect(gabungAlamat(a, { kab: 'Kabupaten Kuningan', provinsi: 'Jawa Barat' })).toBe('Jl. Kota Baru No. 1, RT 02, Kabupaten Kuningan, Jawa Barat');
		expect(gabungAlamat('', { kab: 'Kota Cirebon', provinsi: 'Jawa Barat' })).toBe('Kota Cirebon, Jawa Barat');
	});
	it('data 38 provinsi lengkap dan tidak ada nama yang memutus format alamat', () => {
		const baca = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(`static/wilayah/${f}.json`, 'utf8'));
		const prov = baca('indeks');
		expect(prov).toHaveLength(38);
		let kab = 0, desa = 0;
		for (const [k, n] of prov) for (const [nk, kec] of Object.entries(baca(k))) {
			kab++;
			expect(nk).toMatch(/^(Kabupaten|Kota) /);
			for (const [c, ds] of Object.entries(kec)) for (const d of /** @type {string[]} */ (ds)) {
				desa++;
				// ada desa bernama "Lambang Sari I, II, III"
				if (/,/.test(d)) expect(gabungAlamat(gabungAlamat('Jl. A', { desa: d, kec: c, kab: nk, provinsi: namaProvinsi(n) }), w)).toBe(gabungAlamat('Jl. A', w));
				if (/,/.test(c + namaProvinsi(n))) throw new Error(c);
			}
		}
		expect([kab, desa]).toEqual([514, 83762]);
	});
});
