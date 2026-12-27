/**
 * Pembagian kerja chat: data, hitungan, dan panduan dijawab server tanpa model; model hanya untuk keputusan.
 */
import { describe, expect, it, vi } from 'vitest';
vi.mock('$env/dynamic/private', () => ({ env: { DATABASE_URL: process.env.TEST_DATABASE_URL || 'mysql://uji:uji@127.0.0.1:3398/bizgrow_test' } }));

const { balasSapaan, butuhKeputusan, jawabBantuan, mintaNasihat, pilihTemuan } = await import('$lib/server/chatTanpaAI');
const { akunPengeluaran, rapikanCatatan } = await import('$lib/server/akunBiaya');
const { pasanganProduk } = await import('$lib/server/chatData');
const { normalisasi } = await import('$lib/server/chatNormal');

describe('kapan model dipakai', () => {
	it.each(['kenapa omzet turun', 'saran biar warung rame', 'sebaiknya es teh dijual berapa', 'menurut kamu harga es teh kemahalan gak', 'lebih baik jual biasa atau spesial', 'apa yang harus saya lakukan minggu ini', 'gaji andi kegedean tidak', 'uang saya cukup buat beli kulkas 3jt tidak', 'apa usaha saya sehat'])('%s → keputusan', (t) => expect(butuhKeputusan(t)).toBe(true));
	it.each(['omzet hari ini berapa', 'stok es teh', 'gaji karyawan berapa', 'bandingkan omzet bulan ini dan bulan lalu'])('%s → data saja', (t) => expect(butuhKeputusan(t)).toBe(false));
	it('minta nasihat usaha dibedakan dari cara memakai aplikasi', () => {
		expect(mintaNasihat('gimana cara naikin omzet')).toBe(true);
		expect(mintaNasihat('cara tambah produk')).toBe(false);
	});
});

describe('panduan dari Pusat Bantuan', () => {
	it.each([
		['cara nambah produk baru', /menambah produk/],
		['print struk gimana', /mencetak struk/],
		['lupa sandi', /Lupa password/],
		['cara tutup shift', /menutup shift/],
		['kenapa voucher ditolak', /voucher ditolak/],
		['kamu bisa apa saja', /dilakukan asisten AI/]
	])('%s', (t, pola) => expect(jawabBantuan(t)?.reply).toMatch(pola));
	it.each(['resep nasi goreng', 'cuaca hari ini', 'cara memasak rendang'])('di luar aplikasi tidak dijawab asal: %s', (t) => expect(jawabBantuan(t)).toBeNull());
	it('panduan modul khusus tidak menyerobot, yang mirip ditawarkan sebagai pilihan', () => {
		expect(jawabBantuan('cara ganti harga produk', true)?.reply).not.toMatch(/landing|blok Produk/i);
		const r = jawabBantuan('cara hapus produk', true);
		expect(r?.intent).toBe('klarifikasi:bantuan');
		expect(r?.suggestions.length).toBeGreaterThan(1);
	});
	it('keluhan aplikasi dan pertanyaan identitas dijawab langsung', () => {
		expect(jawabBantuan('aplikasi error terus')?.intent).toBe('instan:bantuan');
		expect(balasSapaan('siapa kamu', { jam: '08:00', unit: null }).reply).toContain('Bizgrow AI');
	});
	it('kata bawaan JavaScript tidak membuat galat', () => {
		for (const k of ['constructor', '__proto__ toString', 'cara constructor']) expect(() => jawabBantuan(k)).not.toThrow();
	});
	it('sapaan dibalas tanpa model', () => {
		expect(balasSapaan('assalamualaikum', { jam: '08:00', unit: 'Warung A' }).reply).toContain('Waalaikumsalam');
		expect(balasSapaan('makasih kak', { jam: '08:00', unit: null }).reply).toContain('Sama-sama');
	});
});

describe('akun biaya dari kata', () => {
	const coa = ['Gaji Chef', 'Bahan Baku', 'Listrik & Air', 'Sewa Tempat', 'Beban Operasional Lainnya'].map((namaAkun, i) => ({ id: `a${i}`, namaAkun, tipeAkun: 'BEBAN_OPERASIONAL' }));
	const akun = (/** @type {string} */ t) => coa.find((c) => c.id === akunPengeluaran(/** @type {any} */ (coa), t)?.id)?.namaAkun;
	it('beli gula tidak pernah masuk akun gaji', () => expect(akun('beli gula 50rb')).toBe('Bahan Baku'));
	it.each([['bayar listrik 200rb', 'Listrik & Air'], ['bayar gaji andi 1jt', 'Gaji Chef'], ['bayar sewa ruko', 'Sewa Tempat']])('%s → %s', (t, a) => expect(akun(t)).toBe(a));
	it('barang modal dan barang asing ditandai belum pasti', () => {
		expect(akunPengeluaran(/** @type {any} */ (coa), 'beli kompor 400rb')?.pasti).toBeFalsy();
		expect(akunPengeluaran(/** @type {any} */ (coa), 'bayar xyzabc 40rb')?.pasti).toBeFalsy();
	});
	it('catatan kartu tanpa nominal', () => expect(rapikanCatatan('beli gula 50rb tunai')).toBe('Beli gula'));
});

describe('data untuk model', () => {
	it('hanya temuan yang menyangkut pertanyaan', () => {
		const w = [{ judul: 'Piutang lewat jatuh tempo', isi: '1 tagihan' }, { judul: '2 produk segera habis', isi: 'Kerupuk' }, { judul: 'Es Teh penjualannya turun', isi: '-41%' }];
		expect(pilihTemuan(w, 'sebaiknya stok apa yang ditambah', []).map((x) => x.judul)).toEqual(['2 produk segera habis']);
		expect(pilihTemuan(w, 'kenapa es teh sepi', ['Es Teh']).map((x) => x.judul)).toEqual(['Es Teh penjualannya turun']);
	});
	it('produk pembanding ikut dibaca', () => {
		const d = [{ nama: 'Bubur Ayam Biasa' }, { nama: 'Bubur Ayam Spesial' }, { nama: 'Nasi Spesial' }];
		expect(pasanganProduk('lebih baik jual bubur ayam biasa atau spesial', d[0], d)).toEqual([d[1]]);
	});
	it.each([['qris masuk berapa bulan ini', /omzet qris/], ['es teh keluar berapa porsi kemarin', /laku berapa/], ['uang habis buat apa aja bulan ini', /pengeluaran terbesar/], ['duit kemana aja minggu ini', /^pengeluaran terbesar minggu/], ['pagi kak stok es teh berapa', /^stok es teh/]])('%s dibaca sebagai pertanyaan data', (t, p) => {
		expect(normalisasi(t).teks).toMatch(p);
	});
});
