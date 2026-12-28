/** Label barcode: kode benar, hasil pindai sama dengan yang tersimpan, dan nama produk tidak bisa menyisipkan HTML. */
import { describe, it, expect } from 'vitest';
import JsBarcode from 'jsbarcode';
import { digitCek, halamanLabel, jenisKode, kodeInternalBaru, kodeProduk, polaBarcode, svgLabel, UKURAN_LABEL } from '../lib/label.js';
import { kunciBocor } from '../lib/server/konsol/sidikKunci.js';

describe('kode', () => {
	it('digit cek sesuai contoh resmi', () => {
		expect([digitCek('400638133393'), digitCek('9638507')]).toEqual([1, 4]);
	});
	it('kode internal selalu EAN-13 sah berawalan 2', () => {
		for (let i = 0; i < 500; i++) {
			const k = kodeInternalBaru();
			expect(k).toMatch(/^2\d{12}$/);
			expect(jenisKode(k)).toBe('EAN13');
		}
	});
	it('jenis barcode', () => {
		expect(['4006381333931', '4006381333932', '96385074', '036000291452', 'KOPI-02', '', 'kopi☕', 'x'.repeat(41)].map(jenisKode)).toEqual(['EAN13', 'CODE128', 'EAN8', 'CODE128', 'CODE128', null, null, null]);
		expect([kodeProduk({ barcode: ' ', sku: 'A1' }), kodeProduk({ barcode: '1', sku: 'A1' }), kodeProduk({})]).toEqual(['A1', '1', '']);
	});
});

describe('gambar label', () => {
	const p = { nama: 'Kopi susu gula aren ukuran besar dengan nama yang sangat panjang', harga: 12000, kode: '4006381333931' };
	it('garis dibulatkan ke titik printer dan muat di semua ukuran', () => {
		for (const u of UKURAN_LABEL) {
			const b = polaBarcode(JsBarcode, p.kode, u.lebar - 1);
			expect(b?.pola).toHaveLength(95);
			expect(b?.kecil, u.id).toBe(false);
			expect(((b?.garis ?? 0) / 0.125) % 1, u.id).toBe(0);
			expect(95 * (b?.garis ?? 0)).toBeLessThan(u.lebar);
		}
		expect(polaBarcode(JsBarcode, 'SKU-YANG-SANGAT-PANJANG-SEKALI-2026', 32)?.kecil).toBe(true);
	});
	it('nama produk di-escape', () => {
		const s = svgLabel(JsBarcode, { ...p, nama: '<img src=x onerror=alert(1)>', kode: '"><b>' }, UKURAN_LABEL[2], { usaha: '<script>' });
		expect(s).not.toMatch(/<img|<script|<b>/);
	});
	it('semua tulisan berada di dalam label', () => {
		for (const u of UKURAN_LABEL)
			for (const m of svgLabel(JsBarcode, p, u, { usaha: 'Kedai' }).matchAll(/ y="([\d.-]+)"/g)) {
				expect(Number(m[1])).toBeGreaterThan(0);
				expect(Number(m[1])).toBeLessThan(u.tinggi);
			}
	});
	it('lembar A4: label yang sudah terpakai dilewati dan tidak keluar kertas', () => {
		const a4 = UKURAN_LABEL.find((u) => u.id === 'a4x65');
		if (!a4) throw new Error('ukuran hilang');
		const html = halamanLabel(Array(65).fill('<svg></svg>'), a4, 10);
		expect(html.match(/<section/g)).toHaveLength(2);
		expect(html.match(/<svg/g)).toHaveLength(65);
		for (const m of html.matchAll(/left:([\d.]+)mm;top:([\d.]+)mm/g)) {
			expect(Number(m[1]) + a4.lebar).toBeLessThanOrEqual(210);
			expect(Number(m[2]) + a4.tinggi).toBeLessThanOrEqual(297);
		}
	});
});

it('konsol mengenali kunci enkripsi yang pernah bocor', () => {
	const sidikAbc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
	expect([kunciBocor('abc', sidikAbc), kunciBocor(' abc ', sidikAbc), kunciBocor('abd', sidikAbc), kunciBocor(undefined), kunciBocor('kunci-baru')]).toEqual([true, true, false, false, false]);
});
