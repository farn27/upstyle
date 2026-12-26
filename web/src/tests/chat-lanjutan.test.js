/**
 * Percakapan bersambung dan bentuk kalimat yang ditemukan salah pada uji puluhan ribu kalimat acak (putaran kedua).
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/server/drizzle', () => ({ db: {}, pool: {} }));

import { normalisasi } from '$lib/server/chatNormal';
import { gabungJawaban, membatalkan, perintahKartu } from '$lib/server/chatLanjutan';
import {
	alasanTidakDicatat, arahDariTeks, bukanOmzetBiaya, hapusTanggal, pecahKejadian, perintahModal, perintahPiutang, periodeDariTeks, tanggalMustahil
} from '$lib/server/chatKonteks';
import { barangTerjual, totalKaliDariTeks } from '$lib/server/aiTransaksi';

const n = (/** @type {string} */ t) => normalisasi(t).teks;
const KINI = new Date('2026-12-26T07:00:00Z');
const KARTU = '📝 **Transaksi terdeteksi**';
const TANYA_ARAH = 'Mau dicatat kak? Ini **uang masuk** atau **uang keluar**?';
/** @param {string[]} giliran user, ai, user, ai, … pesan terakhir = pesan sekarang */
const sambung = (...giliran) => gabungJawaban(n(giliran[giliran.length - 1]), giliran.slice(0, -1).map((content, i) => ({ role: i % 2 ? 'ai' : 'user', content })));

describe('jawaban singkat atas pertanyaan AI', () => {
	it.each([
		[['transfer 100rb', TANYA_ARAH, 'masuk'], 'catat uang masuk: transfer 100rb'],
		[['transfer 100rb', TANYA_ARAH, '2'], 'catat uang keluar: transfer 100rb'],
		[['beli gula', 'nominalnya berapa?', '50rb'], 'beli gula 50rb'],
		[['beli gula 50rb', KARTU, 'eh salah 60rb'], 'beli gula 60rb'],
		[['beli gula 50rb', KARTU, 'pakai qris'], 'beli gula 50rb bayar qris'],
		[['jual es teh 5', KARTU, 'eh 6'], 'jual es teh 6'],
		[['jual es teh 5', KARTU, 'harganya 4500'], 'jual es teh 5 harga 4500'],
		[['beli gula 50rb', KARTU, 'tambah es batu 20rb'], 'catat uang keluar: es batu 20rb']
	])('%j → %s', (giliran, hasil) => expect(sambung(.../** @type {string[]} */ (giliran))).toBe(hasil));

	it('pertanyaan lanjutan memakai konteks sebelumnya', () => {
		expect(sambung('omzet kemarin', 'Omzet…', 'pengeluaran')).toBe('pengeluaran kemarin');
		expect(sambung('omzet kemarin', 'Omzet…', 'pengeluaran', 'Pengeluaran…', 'untung')).toBe('untung kemarin');
		expect(sambung('omzet bulan ini', 'Omzet…', 'yang tertinggi kapan')).toBe('omzet tertinggi bulan ini tanggal berapa');
		expect(sambung('harga es teh', 'Rp5.000', 'stoknya?')).toBe('stok es teh?');
	});

	it('pesan yang berdiri sendiri tidak digabung', () => {
		expect(sambung('beli gula 50rb', KARTU, 'tambah produk es kopi 10rb')).toBeNull();
		expect(sambung('laku 3 es teh', 'Maksudnya produk yang mana?', 'omzet hari ini')).toBeNull();
		expect(sambung('beli gula 50rb', KARTU, 'jual es teh 3')).toBeNull();
	});

	it('"gak jadi", "simpan", "hapus" sesudah kartu', () => {
		const h = [{ role: 'user', content: 'beli gula 50rb' }, { role: 'ai', content: KARTU }];
		expect(membatalkan('tidak jadi', h)).toBe(true);
		expect(perintahKartu('simpan', h)).toBe('simpan');
		expect(perintahKartu('ya', h)).toBe('simpan');
		expect(perintahKartu('hapus', h)).toBe('hapus');
		expect(perintahKartu('simpan', [{ role: 'ai', content: 'Omzet hari ini…' }])).toBeNull();
	});
});

describe('angka yang ditulis tidak lazim', () => {
	it.each([
		['beli gula 12rb x 2', 24000], ['beli gula 2 kg sekilonya 12rb', 24000], ['beli gula 2kg a 12rb', 24000],
		['beli gula 2 kg per kg 12rb', 24000], ['beli telur 2 papan 55rb/papan', 110000]
	])('%s → total %i', (t, total) => expect(totalKaliDariTeks(n(t))).toBe(total));

	it('yang rancu dibiarkan supaya ditanyakan', () => {
		expect(n('beli gula dua empat ribu')).toBe('beli gula dua empat ribu');
		expect(n('beli gula dua puluh empat ribu')).toMatch(/24\.?000/);
	});

	it('ribuan yang diikuti keterangan hari, dan rentang tanggal bertanda hubung', () => {
		expect(n('isi bensin 86 ribu dua hari lalu')).toMatch(/86\s*(rb|ribu) 2 hari lalu/);
		expect(tanggalMustahil(n('omzet tgl 20-25'))).toBeNull();
		expect(periodeDariTeks(n('omzet tgl 20-25'), KINI)[0]).toMatchObject({ mulai: '2026-12-20', akhir: '2026-12-26' });
	});

	it('jam bukan jumlah barang, dan tidak tertukar dengan "11 bulan lalu"', () => {
		expect(hapusTanggal('beli gula 24rb jam 10 pagi')).toBe('beli gula 24rb');
		expect(periodeDariTeks('omzet pukul 11 bulan lalu', KINI)[0]).toMatchObject({ mulai: '2026-11-01', akhir: '2026-12-01' });
		expect(periodeDariTeks('rata-rata omzet per hari minggu lalu', KINI)[0]).toMatchObject({ mulai: '2026-12-14', akhir: '2026-12-21' });
	});

	it('tanggal yang tidak ada', () => {
		expect(tanggalMustahil('beli gula 50rb tanggal 31 februari')).toBeTruthy();
		expect(tanggalMustahil('beli gula 50rb tanggal 28 februari')).toBeNull();
	});
});

describe('bukan omzet, bukan biaya', () => {
	it.each([
		['dapat arisan 2jt', 'arisan'], ['ambil uang kas 100rb buat pribadi', 'pribadi'], ['bayar sekolah anak 300rb', 'pribadi'],
		['tukar uang 100rb', 'pindah_kas'], ['tarik uang dari bank 500rb', 'pindah_kas'],
		['bayar arisan pasar 20rb', null], ['beli susu anak 80rb', null], ['catat uang keluar: bayar sekolah anak 300rb', null]
	])('%s → %s', (t, jenis) => expect(bukanOmzetBiaya(n(t))).toBe(jenis));

	it('modal kembalian dan saldo awal', () => {
		expect(perintahModal('modal kembalian 200rb')).toBe(true);
		expect(perintahModal('saldo awal 500rb')).toBe(true);
	});

	it('barang keluar tetapi uangnya belum masuk = piutang', () => {
		expect(perintahPiutang(n('bu ani beli 8 es teh, ngutang'))).toBe(true);
		expect(perintahPiutang(n('jual 8 es teh ke bu ani, bayarnya besok'))).toBe(true);
		expect(perintahPiutang(n('bu ani bayar utang 50rb'))).toBe(false);
	});
});

describe('beberapa kejadian dalam satu pesan', () => {
	it('tanggal berbeda dan jual-beli bercampur dipisah', () => {
		expect(pecahKejadian('kemarin beli gula 24rb, hari ini beli es batu 10rb', '2026-12-26', KINI)?.map((x) => x.tanggal)).toEqual(['2026-12-25', '2026-12-26']);
		expect(pecahKejadian('jual es teh 3, beli gula 24rb', '2026-12-26', KINI)).toHaveLength(2);
	});
	it('satu kejadian tidak dipecah', () => {
		for (const t of ['uang masuk 72rb jual 8 indomie', 'uang masuk 26rb, jual 4 rinso bayar qris', 'jual 8 es teh, dibayar 50rb', 'bang terima 87.500, jual 5 gula pasir 8 hari lalu', 'terima 38k, jual 19 kopi 3 hari yang lalu bayar transfer', 'beli gula 24rb 2 hari lalu']) expect(pecahKejadian(n(t), '2026-12-26', KINI), t).toBeNull();
	});
	it('nama produk yang disingkat tetap terhitung', () => {
		const daftar = [{ nama: 'Es Teh Manis', hargaJual: 5000 }, { nama: 'Es Teh Jumbo', hargaJual: 5000 }, { nama: 'Teh Tarik', hargaJual: 5000 }];
		expect(barangTerjual('laku es teh manis 3 sama jumbo 2', daftar)?.map((b) => [b.produk.nama, b.qty])).toEqual([['Es Teh Manis', 3], ['Es Teh Jumbo', 2]]);
	});
});

it('bahasa daerah', () => {
	expect(n('tuku gulo 24ewu')).toBe('beli gula 24rb');
	expect(arahDariTeks(n('payu es teh 5'))).toBe('Masuk');
	expect(periodeDariTeks(n('omzet dina iki piro'), KINI)[0]).toMatchObject({ mulai: '2026-12-26' });
	expect(arahDariTeks(n('tadi ada yang beli es teh dua gelas'))).toBe('Masuk');
});

it('WhatsApp tidak menyimpan yang meragukan', () => {
	for (const t of ['dapat arisan 2jt', 'bu ani beli 8 es teh, ngutang', 'beli gula 50rb tanggal 31 februari', 'kemarin beli gula 24rb, hari ini beli es batu 10rb']) expect(alasanTidakDicatat(n(t)), t).toBeTruthy();
	expect(alasanTidakDicatat(n('beli gula 24rb'))).toBeNull();
});
