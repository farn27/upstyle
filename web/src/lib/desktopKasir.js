/**
 * Kasir tetap jalan saat internet mati, dan struk langsung ke printer thermal di aplikasi desktop.
 * Desktop: antrean dan printer dikerjakan Rust (desktop/src-tauri/src: struk.rs, printer.rs, antrean.rs).
 * Browser: antrean disimpan di IndexedDB (antreanBrowser.js), struk lewat jendela cetak biasa.
 */
import { writable } from 'svelte/store';
import { isTauri, panggilDesktop } from '$lib/tauri.js';

/**
 * @typedef {{ jenis: 'sistem', nama: string } | { jenis: 'jaringan', alamat: string }} Tujuan
 * @typedef {{ tujuan: Tujuan | null, lebar: number, potong: boolean, laci: boolean, otomatis: boolean }} PengaturanPrinter
 * @typedef {{ nomor: string, slug: string, total: number, kiriman: Record<string, any>, galat?: string | null }} Transaksi
 */

/** Transaksi yang belum sampai ke server. @type {import('svelte/store').Writable<Transaksi[]>} */
export const antreanKasir = writable([]);

/**
 * Pengaturan printer, atau null bila bukan aplikasi desktop / versinya belum punya fitur kasir.
 * @returns {Promise<PengaturanPrinter | null>}
 */
export async function bacaPrinter() {
	if (!isTauri()) return null;
	try {
		return await panggilDesktop('printer_baca');
	} catch {
		return null;
	}
}

const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** `ORD-<milidetik>-<acak>`: dikenali server sebagai waktu penjualan dan pencegah catatan dobel. */
export function nomorOrderBaru() {
	const acak = crypto.getRandomValues(new Uint8Array(8));
	return `ORD-${Date.now()}-${[...acak].map((b) => HURUF[b % HURUF.length]).join('')}`;
}

/**
 * Data struk di layar → data untuk printer.
 * @param {any} r struk di halaman kasir @param {{ usaha: string, kasir?: string }} info
 */
export function dataStruk(r, info) {
	const angka = (/** @type {any} */ n) => Math.round(Number(n) || 0);
	const rincian = [];
	const potongan = angka(r.discount?.amount);
	if (potongan > 0 || r.servis > 0 || r.pajakResto > 0 || r.ppn > 0) rincian.push({ label: 'Subtotal', nilai: angka(r.subtotal) });
	if (potongan > 0) rincian.push({ label: r.discount.type === 'voucher' ? `Voucher ${r.discount.code}` : 'Diskon', nilai: -potongan });
	if (r.servis > 0) rincian.push({ label: `Service ${r.servisPersen}%`, nilai: angka(r.servis) });
	if (r.pajakResto > 0) rincian.push({ label: `PB1 ${r.pajakPersen}%`, nilai: angka(r.pajakResto) });
	if (r.ppn > 0) rincian.push({ label: r.ppnInklusif ? 'Termasuk PPN' : 'PPN', nilai: angka(r.ppn) });
	return {
		usaha: info.usaha || 'Struk',
		nomor: String(r.id || ''),
		waktu: String(r.date || ''),
		info: [
			{ label: 'Kasir', nilai: info.kasir || '' },
			{ label: 'Pelanggan', nilai: r.customer || '' },
			{ label: 'Antrean', nilai: String(r.queueNumber || '') },
			{ label: 'Meja', nilai: String(r.tableNumber || '') },
			...(r.isian || []).map((/** @type {any} */ f) => ({ label: f.label, nilai: String(f.nilai ?? '') }))
		],
		items: r.items.map((/** @type {any} */ i) => ({ nama: i.nama, qty: Number(i.qty), harga: angka(i.harga_jual), catatan: i.catatan || '' })),
		rincian,
		total: angka(r.total),
		bayar: r.payments.map((/** @type {any} */ p) => ({ label: p.method, nilai: angka(p.amount) })),
		kembali: angka(r.change),
		kaki: 'Terima kasih'
	};
}

/** @param {any} data `data` halaman kasir @param {string} slug @param {string} kasir */
export function dataKatalog(data, slug, kasir) {
	const p = data.profilPos?.pengaturan || null;
	return {
		slug,
		usaha: data.unitName,
		kasir,
		tarifPpn: Number(data.tarifPpn || 0),
		pengaturan: p && { servis: p.servis, pajakResto: p.pajakResto, jenisPesanan: p.jenisPesanan, isian: p.isian, meja: Boolean(p.meja?.aktif) },
		produk: data.products.map((/** @type {any} */ x) => ({
			id: x.id,
			nama: x.nama,
			harga: Math.round(Number(x.harga_jual) || 0),
			kategori: x.nama_kategori || 'Umum',
			kode: [x.barcode, x.sku].filter(Boolean)
		}))
	};
}

/** @returns {Promise<typeof import('./antreanBrowser.js')>} */
async function gudang() {
	if (isTauri())
		return {
			daftar: () => panggilDesktop('antrean_daftar'),
			simpan: (transaksi) => panggilDesktop('antrean_simpan', { transaksi }),
			selesai: (nomor, buang) => panggilDesktop('antrean_selesai', { nomor, buang }),
			tandai: (nomor, galat) => panggilDesktop('antrean_tandai', { nomor, galat })
		};
	return import('./antreanBrowser.js');
}
const adaGudang = () => isTauri() || typeof indexedDB !== 'undefined';

/** @param {Transaksi} transaksi */
export async function simpanOffline(transaksi) {
	await (await gudang()).simpan(transaksi);
	await muatAntrean();
}

export async function muatAntrean() {
	if (!adaGudang()) return [];
	/** @type {Transaksi[]} */
	const daftar = await gudang().then((g) => g.daftar()).catch(() => []);
	antreanKasir.set(daftar);
	return daftar;
}

/** Batalkan transaksi yang ditolak server. Datanya dipindah ke `dibuang`, bukan dihapus. @param {string} nomor */
export async function buangTransaksi(nomor) {
	await (await gudang()).selesai(nomor, true);
	await muatAntrean();
}

let sedangKirim = false;

/**
 * Kirim semua penjualan yang tertunda. Transaksi baru dihapus dari komputer setelah server membalas dengan
 * nomor yang sama; halaman login atau halaman Wi-Fi yang membalas "200 OK" tidak dianggap berhasil.
 * @param {{ ulangiYangDitolak?: boolean, ambil?: typeof fetch }} [opsi]
 * @returns {Promise<{ terkirim: number, ditolak: number }>}
 */
export async function kirimAntrean({ ulangiYangDitolak = false, ambil = fetch } = {}) {
	const hasil = { terkirim: 0, ditolak: 0 };
	if (!adaGudang() || sedangKirim) return hasil;
	sedangKirim = true;
	try {
		const g = await gudang();
		for (const t of await muatAntrean()) {
			if (t.galat && !ulangiYangDitolak) continue;
			/** @type {Response} */
			let res;
			try {
				res = await ambil(`/finance/${t.slug}/pos`, {
					method: 'POST',
					body: JSON.stringify({ ...t.kiriman, order_number: t.nomor, offline: true }),
					signal: AbortSignal.timeout(20_000)
				});
			} catch {
				break; // masih offline
			}
			const isi = await res.json().catch(() => null);
			if (res.ok && isi?.orderNumber === t.nomor) {
				await g.selesai(t.nomor, false);
				hasil.terkirim++;
			} else if (res.status === 404 && !isTauri()) {
				// Browser dipakai bergantian: transaksi milik akun lain menunggu sampai akun itu masuk lagi
			} else if ([400, 404, 409, 422].includes(res.status) && isi?.error) {
				await g.tandai(t.nomor, String(isi.error));
				hasil.ditolak++;
			} else if (res.status !== 403) {
				break; // belum login atau server bermasalah: coba lagi nanti
			}
		}
	} catch (e) {
		console.error('[kasir] antrean gagal dikirim', e);
	} finally {
		sedangKirim = false;
		await muatAntrean();
	}
	return hasil;
}

/**
 * Kirim otomatis selama aplikasi terbuka.
 * @param {(pesan: string) => void} [kabar] pemberitahuan di layar (browser) @returns {() => void} penghenti
 */
export function jagaAntrean(kabar = () => {}) {
	if (!adaGudang()) return () => {};
	const jalan = async () => {
		const { terkirim } = await kirimAntrean();
		if (!terkirim) return;
		const isi = `${terkirim} transaksi sudah tercatat di Bizgrow.`;
		if (isTauri()) panggilDesktop('show_notification', { title: 'Penjualan offline terkirim', body: isi }).catch(() => {});
		else kabar(`Penjualan offline terkirim. ${isi}`);
	};
	jalan();
	const tiap = setInterval(jalan, 60_000);
	window.addEventListener('online', jalan);
	return () => {
		clearInterval(tiap);
		window.removeEventListener('online', jalan);
	};
}
