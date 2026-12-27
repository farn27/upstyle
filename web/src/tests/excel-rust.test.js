/** Ekspor Excel ditulis Rust (lib/server/excel); hasilnya dibaca ulang dengan ExcelJS. */
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { exportKaryawanExcel, exportProdukExcel, exportTransaksiExcel } from '../lib/server/excelExport.js';
import { buatExcel } from '../lib/server/excel/index.js';

const baca = async (/** @type {Buffer} */ b) => {
	const wb = new ExcelJS.Workbook();
	await wb.xlsx.load(/** @type {any} */ (b));
	return wb.worksheets[0];
};

describe('ekspor Excel', () => {
	it('transaksi: isi, total, gaya, dan judul gabungan', async () => {
		const ws = await baca(await exportTransaksiExcel({
			unitName: 'Kedai & Kopi',
			periode: 'Desember 2026',
			transactions: [
				{ tanggal: '2026-12-01 10:00:00', keterangan: 'Es teh <b>&"é 🍜', kategoriTrx: 'MASUK', nominal: '15000.50', metodeBayar: 'QRIS' },
				{ tanggal: '2026-12-02 10:00:00', keterangan: '=1+1', kategoriTrx: 'KELUAR', nominal: 5000 },
				{ tanggal: '', keterangan: null, kategoriTrx: 'KELUAR', nominal: null }
			]
		}));
		expect(ws.name).toBe('Transaksi Keuangan');
		expect(ws.getCell('A1').value).toBe('Laporan Transaksi Keuangan — Kedai & Kopi');
		expect(ws.model.merges).toEqual(['A1:F1', 'A2:F2']);
		expect(/** @type {any[]} */ (ws.getRow(5).values).slice(1)).toEqual([1, '1/12/2026', 'Es teh <b>&"é 🍜', 'MASUK', 15000.5, 'QRIS']);
		expect(ws.getCell('C6').value).toBe('=1+1'); // teks, bukan rumus
		expect(ws.getCell('B7').value ?? '').toBe('');
		expect(ws.getCell('E5').numFmt).toBe('#,##0');
		expect(ws.getCell('E5').font.color?.argb).toBe('FF16A34A');
		expect([9, 10, 11].map((r) => [ws.getCell(`D${r}`).value, ws.getCell(`E${r}`).value])).toEqual([['TOTAL MASUK', 15000.5], ['TOTAL KELUAR', 5000], ['LABA / RUGI', 10000.5]]);
	});

	it('produk dan karyawan: stok tipis disorot, karyawan nonaktif diredupkan', async () => {
		const p = await baca(await exportProdukExcel({ unitName: 'A', products: [{ nama: 'Teh', hargaBeli: '1000.00', hargaJual: '3000', stok: 2 }, { nama: 'Kopi', stok: 90, sku: 'K1' }] }));
		expect(p.getCell('G4').font.color?.argb).toBe('FFDC2626');
		expect(p.getCell('G5').font?.color?.argb).not.toBe('FFDC2626');
		expect([p.getCell('D4').value, p.getCell('E4').value, p.getCell('B5').value]).toEqual(['UMUM', 1000, 'K1']);
		const k = await baca(await exportKaryawanExcel({ unitName: 'A', employees: [{ fullName: 'Budi', salary: '2500000', status: 'inactive' }] }));
		expect(k.getCell('B4').font.color?.argb).toBe('FF94A3B8');
		expect(k.getCell('E4').value).toBe(2500000);
	});

	it('teks terlalu panjang dipotong, data rusak memberi pesan', async () => {
		const ws = await baca(buatExcel({ nama: 'Data', baris: [['é'.repeat(40_000)]] }));
		expect(String(ws.getCell('A1').value)).toHaveLength(32_767);
		expect(() => buatExcel(/** @type {any} */ ({ nama: 'Data' }))).toThrow(/tidak valid/);
		expect(() => buatExcel({ nama: 'nama/salah', baris: [] })).toThrow(/gagal/);
	});
});
