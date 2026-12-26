/**
 * Kalimat pemilik usaha apa adanya → keputusan yang benar. Dikumpulkan dari uji 1.000+ kalimat acak: hampir semua
 * kasus di sini pernah tercatat salah atau dijawab dengan angka yang keliru tanpa ada tanda apa pun.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/server/drizzle', () => ({ db: {}, pool: {} }));

import { normalisasi } from '$lib/server/chatNormal';
import {
	alasanTidakDicatat, arahDariTeks, arahMeragukan, belumTerjadi, bukanOmzetBiaya, jadikanPerintahCatat, kalimatTanya,
	pecahTransaksi, periodeDariTeks, perintahAksi, perintahModal, perintahPiutang, perintahTransaksi, tanggalDariTeks
} from '$lib/server/chatKonteks';
import { barangTerjual, hargaSatuanDariTeks, totalKaliDariTeks } from '$lib/server/aiTransaksi';
import { produkDisebut, rp } from '$lib/server/chatData';

const n = (/** @type {string} */ t) => normalisasi(t).teks;
// Sabtu 26 Des 2026, 14.00 WIB
const KINI = new Date('2026-12-26T07:00:00Z');
const periode = (/** @type {string} */ t) => periodeDariTeks(n(t), KINI).map((p) => [p.mulai, p.akhir]);

describe('arah uang', () => {
	it.each([
		['bu siti bayar utang 50rb', 'Masuk'], ['utang pak budi 50rb lunas', 'Masuk'], ['terjual 15 kerupuk @2rb bayar qris', 'Masuk'],
		['kejual 5 es teh', 'Masuk'], ['dapet 200rb dari jualan', 'Masuk'], ['bayar utang ke agen 200rb', 'Keluar'],
		['saya bayar utang 100rb', 'Keluar'], ['parkir 5rb', 'Keluar'], ['token listrik 100rb', 'Keluar'],
		['balikin uang pelanggan 20rb', 'Keluar'], ['refund 15rb', 'Keluar'], ['beli gula 50rb bayar qris', 'Keluar'], ['hai kak 88ribu untuk beli bawang 3 kg', 'Keluar'], ['kak Rp15.000 untuk beli tisu', 'Keluar'], ['kak sari beli kerupuk 10rb', 'Masuk'], ['kak kang haji umar bayar 64rb', 'Masuk']
	])('%s → %s', (t, arah) => {
		expect(perintahTransaksi(n(t))).toBe(true);
		expect(arahDariTeks(n(t))).toBe(arah);
	});
	it('yang bisa dua arti ditanyakan, bukan ditebak', () => {
		for (const t of ['bayar utang bu siti 50rb', 'transfer 100rb', 'setor 500rb']) expect(arahMeragukan(t), t).toBe(true);
	});
});

describe('tidak boleh menjadi transaksi', () => {
	it.each([
		['besok mau beli gula 30rb', 'rencana'], ['listrik belum bayar 58rb', 'belum'], ['tidak jadi beli gula 30rb', 'batal'],
		['ingatkan bayar wifi 100rb', 'pengingat'], ['kalau jual 20rb untung berapa', 'andai'], ['catat target jualan 500rb', 'target'],
		['harga cabe di pasar 80rb', 'info']
	])('%s → %s', (t, jenis) => {
		expect(belumTerjadi(n(t))).toBe(jenis);
		expect(perintahTransaksi(n(t))).toBe(false);
	});
	it('kata serupa pada transaksi yang sudah terjadi tetap dicatat', () => {
		for (const t of ['beli gula 50rb buat besok', 'beli gula 50rb belum termasuk parkir', 'kemarin lupa catat beli telur 28rb', 'mau catat beli gula 50rb', 'bisa tolong catat beli gula 50rb'])
			expect(perintahTransaksi(n(t)), t).toBe(true);
	});
	it('utang baru, modal, pinjaman, dan pindah kas bukan omzet atau biaya', () => {
		for (const t of ['bu siti ngutang 50rb', 'bu siti belum bayar 50rb', 'utang pak budi 20rb', 'mbak sari ambil 5 bubur belum bayar']) expect(perintahPiutang(n(t)), t).toBe(true);
		for (const t of ['bu siti bayar utang 50rb', 'siapa yang ngutang', 'saya ngutang ke agen 50rb']) expect(perintahPiutang(n(t)), t).toBe(false);
		for (const t of ['setor modal 2jt', 'tambah modal 500rb', 'modal nambah 1jt']) expect(perintahModal(n(t)), t).toBe(true);
		expect(bukanOmzetBiaya('pinjam uang ke bank 2jt')).toBe('pinjaman');
		expect(bukanOmzetBiaya('bayar pinjaman bank 500rb')).toBeNull();
		expect(bukanOmzetBiaya('setor tunai ke bank 500rb')).toBe('pindah_kas');
	});
	it('perintah yang belum bisa dikerjakan dikenali', () => {
		expect(perintahAksi(n('tolong hapus transaksi barusan'))).toBe('hapus_transaksi');
		expect(perintahAksi(n('harga sate telur naikin jadi 5000'))).toBe('ubah_harga');
		expect(perintahAksi(n('tambahin stok es teh manis 20'))).toBe('ubah_stok');
		expect(perintahAksi(n('buatin menu baru es jeruk 6rb'))).toBe('tambah_produk');
		expect(perintahAksi(n('masukkan barang belanjaan 50rb'))).toBeNull();
		expect(perintahAksi(n('beli stok gula 50rb'))).toBeNull();
	});
	it('jalur WhatsApp yang langsung menyimpan menolak semuanya, dan menerima transaksi biasa', () => {
		for (const t of ['omzet hari ini berapa', 'besok beli gula 30rb', 'bu siti ngutang 50rb', 'setor modal 1jt', 'transfer 100rb', 'beli gula 50rb, parkir 5rb', 'hapus transaksi tadi'])
			expect(alasanTidakDicatat(n(t)), t).toBeTruthy();
		for (const t of ['beli gula 50rb', 'jual 5 es teh 25rb', 'uang masuk: transfer 100rb', 'kemarin beli gas 22rb']) expect(alasanTidakDicatat(n(t)), t).toBeNull();
	});
	it('tombol "sudah terjadi" menghasilkan perintah catat yang sah', () => {
		const p = jadikanPerintahCatat('besok mau beli gula 30rb');
		expect(p).toBe('catat beli gula 30rb');
		expect(perintahTransaksi(p)).toBe(true);
	});
});

describe('jumlah dan harga', () => {
	it('harga satuan dikalikan', () => {
		expect(hargaSatuanDariTeks('jual 5 es teh @5000')).toBe(5000);
		expect(hargaSatuanDariTeks('jual 5 es teh 5rb an')).toBe(5000);
		expect(hargaSatuanDariTeks('jual 5 es teh 25rb')).toBe(0);
		expect(totalKaliDariTeks('jual es teh manis 5 x 4500')).toBe(22500);
		expect(totalKaliDariTeks('beli gula 2kg 15rb/kg')).toBe(30000);
		expect(totalKaliDariTeks('beli susu 3 kotak 18rb per kotak')).toBe(54000);
		expect(totalKaliDariTeks('beli minyak 2 liter @18rb')).toBe(36000);
		expect(totalKaliDariTeks('beli gula 2kg 30rb')).toBe(0);
	});
	it('beberapa produk dalam satu kalimat', () => {
		const daftar = [{ nama: 'Es Teh', hargaJual: 4000 }, { nama: 'Es Teh Manis', hargaJual: 5000 }, { nama: 'Bubur Ayam Biasa', hargaJual: 10000 }];
		const baca = (/** @type {string} */ t) => barangTerjual(t, daftar)?.map((b) => [b.produk.nama, b.qty]) ?? null;
		expect(baca('laku 3 es teh manis 2 bubur ayam biasa')).toEqual([['Es Teh Manis', 3], ['Bubur Ayam Biasa', 2]]);
		expect(baca('laku es teh manis 3 bubur ayam biasa 4')).toEqual([['Es Teh Manis', 3], ['Bubur Ayam Biasa', 4]]);
		expect(baca('laku 3 es teh manis')).toBeNull();
		expect(baca('laku es teh manis dan bubur ayam biasa')).toBeNull();
	});
	it('beberapa transaksi dipecah; yang tidak jelas tidak ditebak', () => {
		expect(pecahTransaksi('beli gula 50rb, es batu 20rb dan parkir 5rb')?.map((x) => x.arah)).toEqual(['Keluar', 'Keluar', 'Keluar']);
		expect(pecahTransaksi('laku kopi 100rb terus beli gula 30rb')?.map((x) => x.arah)).toEqual(['Masuk', 'Keluar']);
		expect(pecahTransaksi('belanja sayur 1,5jt, ayam 700rb')).toHaveLength(2);
		for (const t of ['beli gula 50rb kembalian 20rb', 'beli gula sama kopi 80rb', 'transfer 50rb dan beli gula 20rb']) expect(pecahTransaksi(t), t).toBeNull();
	});
	it('angka minus ditulis -Rp', () => expect(rp(-7000)).toBe('-Rp7.000'));
});

describe('waktu', () => {
	it.each([
		['omzet tanggal 3 sampai 9', '2026-12-03', '2026-12-10'], ['omzet tgl 3-9', '2026-12-03', '2026-12-10'],
		['omzet 28 nov s/d 3 des', '2026-11-28', '2026-12-04'], ['omzet antara tanggal 5 dan 9', '2026-12-05', '2026-12-10'],
		['omzet tanggal 30 sampai 5', '2026-11-30', '2026-12-06'], ['omzet sejak tanggal 20', '2026-12-20', '2026-12-27'],
		['omzet hari rabu kemarin', '2026-12-23', '2026-12-24'], ['omzet senin minggu lalu', '2026-12-14', '2026-12-15'],
		['omzet 2 minggu terakhir', '2026-12-13', '2026-12-27'], ['omzet tahun 2025', '2025-01-01', '2026-01-01'],
		['omzet desember tahun 2025', '2025-12-01', '2026-01-01'], ['omzet semester ini', '2026-07-01', '2026-12-27'],
		['omzet dua minggu lalu', '2026-12-07', '2026-12-14'], ['omzet 3 bulan lalu', '2026-09-01', '2026-10-01'],
		['belanja sebulan ini', '2026-11-27', '2026-12-27'], ['omzet bulan lalu', '2026-11-01', '2026-12-01'],
		['omzet minggu kemarin', '2026-12-14', '2026-12-21']
	])('%s', (t, mulai, akhir) => expect(periode(t)).toEqual([[mulai, akhir]]));
	it('kebiasaan dan masa depan bukan tanggal', () => {
		for (const t of ['omzet tiap senin', 'omzet bulan depan', 'jumat depan libur']) expect(periode(t), t).toEqual([]);
		expect(tanggalDariTeks('tgl 11-12-2026', KINI)).toBe('2026-12-11');
	});
});

describe('tanya dan produk', () => {
	it('pertanyaan dan permintaan daftar tidak dianggap transaksi', () => {
		for (const t of ['untung gak kalau jual 5rb', 'sebutin 3 produk paling gak laku', 'es teh laku berapa']) expect(kalimatTanya(n(t)), t).toBe(true);
	});
	it('nama produk sebagian tetap ketemu, tidak menarik produk lain', () => {
		const daftar = ['Es Teh Manis', 'Es Teh Lemon', 'Teh Tarik', 'Bubur Ayam Biasa'].map((nama) => ({ nama }));
		const cari = (/** @type {string} */ t) => produkDisebut(t, daftar).map((d) => d.nama);
		expect(cari('stok es teh manis berapa')).toEqual(['Es Teh Manis']);
		expect(cari('stok es teh berapa')).toEqual(['Es Teh Manis', 'Es Teh Lemon']);
		expect(cari('yang lemon masih ada?')).toEqual(['Es Teh Lemon']);
		expect(cari('omzet hari ini berapa')).toEqual([]);
	});
});
