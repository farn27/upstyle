/**
 * Tur singkat (driver.js). Muncul sendiri hanya untuk akun yang masih kosong; setelah itu bisa diulang
 * dari menu akun ("Tur halaman ini") atau Pusat Bantuan.
 */
import { get, writable } from 'svelte/store';

/** Tur halaman yang sedang dibuka, null bila tidak ada. @type {import('svelte/store').Writable<(() => void) | null>} */
export const turHalaman = writable(null);

/** @typedef {{ di?: string, judul: string, isi: string }} Langkah `di` = elemen yang ditunjuk; dilewati bila tidak tampil */
/** @type {Record<'beranda' | 'unit' | 'kasir', Langkah[]>} */
export const TUR = {
	beranda: [
		{ judul: 'Selamat datang di Bizgrow', isi: 'Tur ini memperkenalkan bagian utamanya. Bisa ditutup kapan saja.' },
		{ di: '[aria-labelledby="bd-unit"]', judul: 'Mulai dari unit usaha', isi: 'Satu unit untuk satu toko atau cabang. Kasir, stok, dan laporannya terpisah per unit.' },
		{ di: '[aria-labelledby="bd-bagian"]', judul: 'Semua bagian ada di sini', isi: 'Buka keuangan, pelanggan, iklan, atau toko online langsung dari daftar ini.' },
		{ di: '[data-tur="cari"]', judul: 'Cari menu', isi: 'Ketik nama menu untuk langsung membukanya. Di komputer, tekan Ctrl + K.' },
		{ di: '[data-tur="ai"]', judul: 'Tanya AI', isi: 'Tanya soal penjualan, stok, atau cara memakai fitur dengan bahasa sehari-hari.' }
	],
	unit: [
		{ di: '[data-tur="menu-produk"]', judul: '1. Isi produk', isi: 'Tambahkan barang atau jasa yang dijual beserta harga dan stoknya. Bisa juga impor dari Excel.' },
		{ di: '[data-tur="menu-pos"]', judul: '2. Mulai berjualan', isi: 'Buka kasir di sini. Stok berkurang dan penjualan tercatat sendiri.' },
		{ di: '[data-tur="catat"]', judul: '3. Catat pengeluaran', isi: 'Belanja bahan, listrik, dan uang masuk di luar kasir dicatat lewat tombol ini.' },
		{ di: '[data-tur="menu-laporan"]', judul: '4. Lihat hasilnya', isi: 'Laba rugi, arus kas, dan neraca tersusun dari catatanmu.' }
	],
	kasir: [
		{ di: '[data-tur="produk"]', judul: 'Pilih produk', isi: 'Ketuk produk untuk memasukkannya ke keranjang.' },
		{ di: '[data-tur="cari-produk"]', judul: 'Cari atau pindai', isi: 'Ketik nama produk, atau pindai barcode dengan kamera maupun alat pemindai.' },
		{ di: '[data-testid="tombol-printer"]', judul: 'Printer struk', isi: 'Sambungkan printer thermal di sini supaya struk langsung keluar setelah pembayaran.' },
		{ di: '[data-tur="riwayat"]', judul: 'Riwayat dan retur', isi: 'Lihat transaksi sebelumnya atau proses pengembalian barang.' }
	]
};

const KUNCI = 'bizgrow_tur';
/** @returns {Record<string, 1>} */
const baca = () => { try { return JSON.parse(localStorage.getItem(KUNCI) || '{}'); } catch { return {}; } };
/** @param {string[]} nama */
const tandai = (nama) => { try { localStorage.setItem(KUNCI, JSON.stringify({ ...baca(), ...Object.fromEntries(nama.map((n) => [n, 1])) })); } catch { /* penyimpanan diblokir */ } };

/** Elemen pertama yang benar-benar terlihat. @param {string} pemilih */
const terlihat = (pemilih) => [.../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(pemilih))].find((e) => e.checkVisibility({ visibilityProperty: true }) && e.getClientRects().length);

/** @type {{ destroy: () => void } | null} */
let jalan = null;

/** @param {keyof typeof TUR} nama */
export async function mulaiTur(nama) {
	const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css'), import('./tur.css')]);
	jalan?.destroy();
	const steps = TUR[nama]
		.map((l) => ({ element: l.di && terlihat(l.di), popover: { title: l.judul, description: l.isi }, wajib: l.di }))
		.filter((l) => l.element || !l.wajib)
		.map(({ element, popover }) => (element ? { element, popover } : { popover }));
	if (!steps.length) return;
	const d = driver({
		steps,
		showProgress: steps.length > 1,
		progressText: '{{current}} dari {{total}}',
		nextBtnText: 'Lanjut',
		prevBtnText: 'Kembali',
		doneBtnText: 'Selesai',
		popoverClass: 'tur-bizgrow',
		overlayColor: '#0f0d16',
		overlayOpacity: 0.55,
		stagePadding: 6,
		stageRadius: 14,
		disableActiveInteraction: true,
		animate: !matchMedia('(prefers-reduced-motion: reduce)').matches,
		onDestroyed: () => { jalan = null; }
	});
	jalan = d;
	d.drive();
}

/**
 * Dipanggil halaman yang punya tur (di onMount).
 * @param {keyof typeof TUR} nama
 * @param {{ baru?: boolean }} [opsi] baru = datanya masih kosong, jadi tur boleh muncul sendiri (sekali)
 * @returns {() => void}
 */
export function pasangTur(nama, { baru = false } = {}) {
	const buka = () => { mulaiTur(nama).catch((e) => console.warn('[tur]', e)); };
	turHalaman.set(buka);
	const alamat = new URL(location.href);
	const diminta = alamat.searchParams.has('tur');
	if (diminta) {
		alamat.searchParams.delete('tur');
		history.replaceState(history.state, '', alamat);
	}
	const sudah = baca();
	// Kasir hanya otomatis bagi akun baru, yaitu yang tur unitnya tadi muncul sendiri di perangkat ini
	const otomatis = !sudah[nama] && (baru || (nama === 'kasir' && sudah.unit));
	/** @type {any} */
	let t;
	if (otomatis) tandai([nama]); // tur yang diminta sendiri tidak dihitung, supaya tidak memancing tur kasir otomatis
	if (diminta || otomatis) {
		t = setTimeout(buka, 600); // tunggu halaman selesai tampil
	}
	return () => {
		clearTimeout(t);
		jalan?.destroy();
		if (get(turHalaman) === buka) turHalaman.set(null);
	};
}
