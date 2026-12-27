/**
 * Ekspor Excel bergaya (transaksi, produk, karyawan). Tata letak di sini, filenya ditulis Rust (lib/server/excel).
 */
import { buatExcel } from './excel/index.js';

const BIRU = '1E3A8A';
const HIJAU = '16A34A';
const MERAH = 'DC2626';
/** @type {import('./excel/index.js').Gaya} */
const KEPALA = { tebal: true, tengah: true, ukuran: 10, warna: 'FFFFFF', latar: BIRU, garisBawah: ['thin', '3B82F6'] };
/** @type {import('./excel/index.js').Gaya} */
const JUDUL = { tebal: true, tengah: true, ukuran: 14, warna: BIRU };
const RIBUAN = '#,##0';

/** Export transaksi keuangan ke Excel @param {{ unitName: string, transactions?: any[], periode?: string }} p */
export async function exportTransaksiExcel({ unitName, transactions = [], periode = '' }) {
	/** @type {['hair', string]} */
	const garisBawah = ['hair', 'E2E8F0'];
	const gaya = [
		JUDUL,
		{ tengah: true, ukuran: 10, warna: '64748B' },
		KEPALA,
		{ garisBawah },
		{ garisBawah, tebal: true, warna: HIJAU },
		{ garisBawah, tebal: true, warna: MERAH },
		{ garisBawah, warna: HIJAU, format: RIBUAN },
		{ garisBawah, warna: MERAH, format: RIBUAN },
		{ tebal: true },
		{ tebal: true, warna: HIJAU, format: RIBUAN },
		{ tebal: true, warna: MERAH, format: RIBUAN },
		{ tebal: true, ukuran: 11 },
		{ tebal: true, ukuran: 11, warna: HIJAU, format: RIBUAN },
		{ tebal: true, ukuran: 11, warna: MERAH, format: RIBUAN }
	];
	const tgl = new Intl.DateTimeFormat('id-ID'); // satu pemformat untuk semua baris; membuatnya per baris lambat
	let masuk = 0;
	let keluar = 0;
	/** @type {import('./excel/index.js').Sel[][]} */
	const baris = [
		[[0, `Laporan Transaksi Keuangan — ${unitName}`]],
		[[1, periode || new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })]],
		[],
		['No', 'Tanggal', 'Keterangan', 'Kategori', 'Nominal (Rp)', 'Metode'].map((k) => [2, k])
	];
	transactions.forEach((tx, i) => {
		const isMasuk = tx.kategoriTrx === 'MASUK';
		const nominal = Number(tx.nominal || 0);
		if (isMasuk) masuk += nominal;
		else keluar += nominal;
		const waktu = new Date(tx.tanggal);
		baris.push([
			[3, i + 1],
			[3, Number.isNaN(waktu.getTime()) ? '' : tgl.format(waktu)],
			[3, tx.keterangan || ''],
			[isMasuk ? 4 : 5, tx.kategoriTrx],
			[isMasuk ? 6 : 7, nominal],
			[3, tx.metodeBayar || 'KAS']
		]);
	});
	const laba = masuk - keluar;
	baris.push(
		[],
		[null, null, null, [8, 'TOTAL MASUK'], [9, masuk]],
		[null, null, null, [8, 'TOTAL KELUAR'], [10, keluar]],
		[null, null, null, [11, 'LABA / RUGI'], [laba >= 0 ? 12 : 13, laba]]
	);
	return buatExcel({ nama: 'Transaksi Keuangan', pembuat: 'Bizgrow ERP', lebar: [5, 14, 40, 12, 18, 12], gaya, gabung: [[0, 0, 5], [1, 0, 5]], baris });
}

/** Export data produk ke Excel @param {{ unitName: string, products?: any[] }} p */
export async function exportProdukExcel({ unitName, products = [] }) {
	/** @type {import('./excel/index.js').Sel[][]} */
	const baris = [
		[[0, `Katalog Produk — ${unitName}`]],
		[],
		['No', 'SKU', 'Nama Produk', 'Kategori', 'Harga Beli', 'Harga Jual', 'Stok', 'Status'].map((k) => [1, k]),
		...products.map((p, i) => /** @type {import('./excel/index.js').Sel[]} */ ([
			i + 1,
			p.sku || '',
			p.nama,
			p.kategori || 'UMUM',
			[2, Number(p.hargaBeli || 0)],
			[2, Number(p.hargaJual || 0)],
			(p.stok || 0) <= (p.minStok || 5) ? [3, p.stok || 0] : p.stok || 0, // stok tipis disorot
			p.status || 'active'
		]))
	];
	return buatExcel({
		nama: 'Katalog Produk',
		lebar: [5, 14, 35, 16, 16, 16, 8, 10],
		gaya: [JUDUL, KEPALA, { format: RIBUAN }, { tebal: true, warna: MERAH, latar: 'FEF2F2' }],
		gabung: [[0, 0, 7]],
		baris
	});
}

/** Export data karyawan ke Excel @param {{ unitName: string, employees?: any[] }} p */
export async function exportKaryawanExcel({ unitName, employees = [] }) {
	/** @type {import('./excel/index.js').Sel[][]} */
	const baris = [
		[[0, `Data Karyawan — ${unitName}`]],
		[],
		['No', 'Nama Lengkap', 'Jabatan', 'Divisi', 'Gaji Pokok', 'Status', 'Tanggal Gabung'].map((k) => [1, k]),
		...employees.map((e, i) => {
			const nonaktif = e.status === 'inactive';
			const sel = (/** @type {any} */ v) => /** @type {import('./excel/index.js').Sel} */ (nonaktif ? [4, v] : v);
			return [
				sel(i + 1), sel(e.fullName || ''), sel(e.position || ''), sel(e.division || ''),
				/** @type {import('./excel/index.js').Sel} */ ([nonaktif ? 3 : 2, Number(e.salary || 0)]),
				sel(e.status || 'active'), sel(e.joinDate || '')
			];
		})
	];
	return buatExcel({
		nama: 'Data Karyawan',
		lebar: [5, 30, 20, 18, 16, 10, 14],
		gaya: [JUDUL, KEPALA, { format: RIBUAN }, { warna: '94A3B8', format: RIBUAN }, { warna: '94A3B8' }],
		gabung: [[0, 0, 6]],
		baris
	});
}
