/** Hitungan Pusat Iklan: laba, putusan, simulasi, uji A/B, dan pembaca CSV. Tanpa database. */
import { describe, expect, it } from 'vitest';
import { bandingkan, jenuh, lengkapi, normalKum, pindahAnggaran, platformDari, poissonKum, rasioModal, simulasi } from '../lib/iklan/hitung.js';
import { bacaAngka, bacaLaporan, bacaTanggal, bacaTeks, pecahCsv } from '../lib/iklan/csv.js';
import { angkaKarangan, periksaTeks } from '../lib/iklan/teks.js';

const nol = { biaya: 0, tayang: 0, klik: 0, kunjungan: 0, pesanan: 0, omzet: 0, hpp: 0, omzetTanpaModal: 0 };
const u = { rasio: 0.6, labaPerPesanan: 20000 };
const h = (/** @type {any} */ x) => lengkapi({ ...nol, ...x }, u);

describe('Laba dan putusan', () => {
	it('laba = omzet − modal − biaya iklan', () => {
		const r = h({ biaya: 100000, pesanan: 20, omzet: 1000000, hpp: 600000, kunjungan: 300, klik: 400 });
		expect(r).toMatchObject({ labaKotor: 400000, laba: 300000, batasBiaya: 20000, biayaPerPesanan: 5000, balik: 10, putusan: 'untung' });
	});
	it('modal yang tidak diketahui ditaksir dan ditandai, tidak dianggap nol', () => {
		expect(h({ omzet: 100000, omzetTanpaModal: 100000, pesanan: 1 })).toMatchObject({ modal: 60000, modalTaksir: 60000, modalLengkap: true });
		const r = lengkapi({ ...nol, biaya: 5000, omzet: 100000, omzetTanpaModal: 100000, pesanan: 1 }, { rasio: null, labaPerPesanan: null });
		expect(r).toMatchObject({ modalLengkap: false, putusan: 'modal-kosong' });
		expect(rasioModal({ omzet: 100, hpp: 30, omzetTanpaModal: 50 })).toBe(0.6);
		expect(rasioModal({ omzet: 100, hpp: 0, omzetTanpaModal: 100 })).toBeNull();
	});
	it('tidak menyebut rugi dari data yang masih mungkin kebetulan', () => {
		expect(h({ biaya: 30000, klik: 40, kunjungan: 35 }).putusan).toBe('belum-pasti'); // λ 1,5: nol pesanan masih wajar
		expect(h({ biaya: 60000, klik: 80, kunjungan: 70 }).putusan).toBe('rugi'); // λ 3: peluang nol pesanan 5%
		expect(h({ biaya: 20000, klik: 40, kunjungan: 35, pesanan: 2, omzet: 100000, hpp: 60000 }).putusan).toBe('belum-pasti'); // baru 2 pesanan
	});
	it('iklan yang tautannya tidak terlacak tidak boleh divonis rugi', () => {
		expect(h({ biaya: 500000, klik: 900, kunjungan: 0 }).putusan).toBe('belum-terlacak');
		expect(h({ biaya: 500000, klik: 900, kunjungan: 40 }).putusan).toBe('belum-terlacak');
		expect(h({ biaya: 500000, klik: 900, kunjungan: 3, pesanan: 1, omzet: 50000, hpp: 30000 }).putusan).toBe('belum-terlacak'); // satu pesanan kebetulan tercatat
		expect(h({ biaya: 100000, klik: 900, kunjungan: 3, pesanan: 30, omzet: 1500000, hpp: 900000 }).putusan).toBe('untung');
		expect(h({ biaya: 500000, klik: 900, kunjungan: 700 }).putusan).toBe('rugi');
		expect(h({ biaya: 500000, klik: 900, kunjungan: 700, ganda: true }).putusan).toBe('belum-terlacak');
	});
	it('kondisi pinggir: tanpa biaya, dijual di bawah modal, belum ada penjualan sama sekali', () => {
		expect(h({}).putusan).toBe('belum-jalan');
		expect(h({ tanpaBiaya: true, pesanan: 3 }).putusan).toBe('tanpa-biaya');
		expect(h({ biaya: 1000, pesanan: 5, omzet: 100000, hpp: 120000 }).putusan).toBe('rugi');
		expect(lengkapi({ ...nol, biaya: 90000 }, { rasio: null, labaPerPesanan: null }).putusan).toBe('belum-pasti');
	});
	it('fungsi peluang cocok dengan tabel', () => {
		expect(poissonKum(0, 3)).toBeCloseTo(0.0498, 3); expect(poissonKum(5, 5)).toBeCloseTo(0.616, 3); expect(poissonKum(600, 600)).toBeCloseTo(0.51, 1); expect(poissonKum(-1, 2)).toBe(0);
		expect(normalKum(1.96)).toBeCloseTo(0.975, 3); expect(normalKum(-1.96)).toBeCloseTo(0.025, 3);
	});
	it('platform dikenali dari sumber', () => { expect(platformDari('instagram')).toBe('meta'); expect(platformDari('youtube')).toBe('google'); expect(platformDari('whatsapp')).toBeNull(); });
});
describe('Alat bantu keputusan', () => {
	it('simulasi menampilkan rentang dan titik impas', () => {
		const s = simulasi({ anggaran: 50000, hari: 10, biayaPerKlik: 500, konversi: 0.02, nilaiPesanan: 60000, modal: 30000 });
		expect(s).toMatchObject({ biaya: 500000, klik: 1000, pesanan: 20, omzet: 1200000, laba: 100000, balikImpas: 2 });
		expect(s.impas).toBeCloseTo(0.01667, 4); expect(s.rendah).toBeLessThan(20); expect(s.labaRendah).toBeLessThan(s.laba);
		expect(simulasi({ anggaran: 0, hari: 0, biayaPerKlik: 0, konversi: 0, nilaiPesanan: 0, modal: 0 })).toMatchObject({ pesanan: 0, laba: 0, impas: null });
	});
	it('uji A/B diam bila data kurang, dan tidak memilih pemenang dari selisih kecil', () => {
		expect(bandingkan({ nama: 'a', kunjungan: 50, pesanan: 9 }, { nama: 'b', kunjungan: 50, pesanan: 1 }).cukup).toBe(false);
		expect(bandingkan({ nama: 'a', kunjungan: 500, pesanan: 15 }, { nama: 'b', kunjungan: 500, pesanan: 12 }).menang).toBeNull();
		expect(bandingkan({ nama: 'a', kunjungan: 1000, pesanan: 60 }, { nama: 'b', kunjungan: 1000, pesanan: 25 }).menang).toBe('a');
	});
	it('pindah anggaran tidak pernah menambah total', () => {
		const x = (/** @type {number} */ id, /** @type {string} */ putusan, anggaran = 100000, balik = 2) => ({ id, nama: `i${id}`, status: 'AKTIF', bisaAnggaran: true, putusan, anggaran, balik });
		const p = pindahAnggaran([x(1, 'rugi'), x(2, 'untung', 50000, 5), x(3, 'untung', 200000, 3), x(4, 'belum-pasti')]);
		expect(p.reduce((n, a) => n + a.baru - a.lama, 0)).toBeLessThanOrEqual(0);
		for (const a of p) expect(a.baru).toBeLessThanOrEqual(a.lama * 1.2);
		expect(p.map((a) => a.id)).toEqual([1, 2, 3]);
		expect(pindahAnggaran([x(1, 'rugi')])).toEqual([]); expect(pindahAnggaran([x(1, 'untung')])).toEqual([]);
	});
	it('iklan jenuh hanya bila turunnya nyata', () => {
		expect(jenuh({ tayang: 10000, klik: 100 }, { tayang: 10000, klik: 200 })).toBeCloseTo(0.5);
		expect(jenuh({ tayang: 10000, klik: 180 }, { tayang: 10000, klik: 200 })).toBeNull(); expect(jenuh({ tayang: 100, klik: 0 }, { tayang: 100, klik: 5 })).toBeNull();
	});
});
describe('Laporan CSV', () => {
	it('angka dan tanggal gaya Indonesia maupun Inggris', () => {
		for (const [a, b] of [['1.234.567', 1234567], ['1,234,567.50', 1234567.5], ['1.234.567,50', 1234567.5], ['Rp 25.000', 25000], ['12,5', 12.5], ['12.50', 12.5], ['--', 0], ['', 0], ['500', 500]]) expect(bacaAngka(a)).toBe(b);
		expect(bacaAngka('=1+1')).toBeNaN(); expect(bacaAngka('abc')).toBeNaN();
		for (const [a, b] of [['2026-12-01', '2026-12-01'], ['01/12/2026', '2026-12-01'], ['12/25/2026', '2026-12-25'], ['5 Des 2026', '2026-12-05'], ['Dec 5, 2026', '2026-12-05'], ['31/02/2026', ''], ['x', '']]) expect(bacaTanggal(a)).toBe(b);
	});
	it('laporan Meta berbahasa Indonesia per hari', () => {
		const r = bacaLaporan('\ufeffNama kampanye,Hari,Jumlah yang dibelanjakan (IDR),Impresi,Klik tautan,Klik (semua)\r\n"Promo, Teh",2026-12-01,25000,1000,40,60\r\n"Promo, Teh",2026-12-02,30000,1200,50,70\r\nTotal,,55000,,,\r\n', '2026-12-10');
		expect(r.baris).toHaveLength(2); expect(r.baris[0]).toMatchObject({ nama: 'Promo, Teh', tanggal: '2026-12-01', biaya: 25000, tayang: 1000, klik: 40 }); expect(r.dirata).toBe(false);
	});
	it('laporan Google berjudul, dipisah tab, UTF-16', () => {
		const t = 'Laporan kampanye\n1 Desember 2026 - 2 Desember 2026\nKampanye\tHari\tKode mata uang\tBiaya\tTayangan\tKlik\nBrand\t2026-12-01\tIDR\t12.500,00\t300\t9\nTotal: Akun\t--\tIDR\t12.500,00\t300\t9\n';
		const b = new Uint8Array([0xff, 0xfe, ...new Uint8Array(new Uint16Array([...t].map((c) => c.charCodeAt(0))).buffer)]);
		expect(bacaLaporan(bacaTeks(b), '2026-12-10').baris).toEqual([{ nama: 'Brand', id: '', tanggal: '2026-12-01', biaya: 12500, tayang: 300, klik: 9, konversi: 0 }]);
	});
	it('laporan rentang dibagi rata dan totalnya tetap', () => {
		const r = bacaLaporan('Campaign name,Campaign ID,Reporting starts,Reporting ends,Amount spent (IDR)\nA,123,2026-12-01,2026-12-04,100000\n', '2026-12-10');
		expect(r.dirata).toBe(true); expect(r.baris).toHaveLength(4); expect(r.baris.reduce((n, b) => n + b.biaya, 0)).toBe(100000); expect(r.baris[0].id).toBe('123');
	});
	it('berkas salah ditolak dengan alasan yang bisa ditindaklanjuti', () => {
		expect(bacaLaporan('a,b\n1,2', '2026-12-10').galat).toMatch(/Kolom nama kampanye/);
		expect(bacaLaporan('Campaign name,Amount spent\nA,5', '2026-12-10').galat).toMatch(/tanggal/);
		expect(bacaLaporan('Campaign,Day,Cost,Currency\nA,2026-12-01,5,USD', '2026-12-10').galat).toMatch(/USD/);
		expect(bacaLaporan('Campaign,Day,Cost\nA,2026-12-01,-5\nB,2027-12-01,5', '2026-12-10').galat).toMatch(/Tidak ada baris/);
		expect(bacaLaporan('', '2026-12-10').galat).toBeTruthy();
		expect(pecahCsv('a,"b\n""c""",d\r\n\r\ne', ',')).toEqual([['a', 'b\n"c"', 'd'], ['e']]);
	});
});
describe('Teks iklan', () => {
	it('klaim berisiko diperingatkan', () => { expect(periksaTeks('Teh paling enak, 100% ampuh menyembuhkan!!!')).toHaveLength(4); expect(periksaTeks('Es teh leci segar, pesan lewat WhatsApp.')).toEqual([]); });
	it('angka yang tidak diberikan pemilik ketahuan', () => {
		expect(angkaKarangan('Diskon 50% hanya 15 ribu', '{"harga":"Rp 15.000"}')).toEqual(['50']);
		expect(angkaKarangan('Cuma Rp15.000.', 'harga Rp 15.000')).toEqual([]);
	});
});
