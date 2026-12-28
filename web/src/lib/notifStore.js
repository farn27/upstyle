import { writable } from 'svelte/store';
import { toast } from 'svelte-sonner';

export const notifications = writable([]);
export const showRedDot = writable(false);

/** Pesan yang nadanya gagal atau peringatan, walau pemanggilnya tidak menyebut jenisnya. */
const NADA_GAGAL = /^(❌|⚠️|error\b)|\b(gagal|wajib|tidak bisa|tidak valid|belum|kesalahan|habis|tidak (men)?cukup|kosong|maksimal)\b/i;

/**
 * Notifikasi singkat di layar (svelte-sonner). Pengganti alert().
 * @param {unknown} pesan
 * @param {'success' | 'error' | 'info'} [jenis] kosong = ditebak dari isi pesan
 */
export function kabari(pesan, jenis) {
	const teks = String(pesan ?? '').trim();
	if (!teks) return;
	const j = jenis || (NADA_GAGAL.test(teks) ? 'error' : 'success');
	// Ikon sudah disediakan toast; emoji status di depan pesan tidak perlu tampil dua kali
	const bersih = teks.replace(/^(✅|❌|⚠️)\s*/u, '');
	// Pesan sama yang muncul beruntun (mis. tombol ditekan berkali-kali) cukup tampil satu
	toast[j](bersih, { id: `${j}:${bersih}`, duration: j === 'error' ? 6000 : 3500 });
}

/** Dipakai banyak halaman: `toastPesan.set('...')`. Mengosongkannya tidak perlu lagi, toast hilang sendiri. */
export const toastPesan = { set: (/** @type {unknown} */ pesan) => kabari(pesan) };

/** @param {string} pesan @param {'success' | 'error' | 'info'} [jenis] */
export function addNotif(pesan, jenis) {
	const waktu = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
	notifications.update((n) => [{ pesan, waktu, is_new: true }, ...n].slice(0, 5));
	showRedDot.set(true); // Titik merah menyala
	kabari(pesan, jenis);
}

// FUNGSI BARU: Panggil ini saat lonceng diklik
export function clearRedDot() {
	showRedDot.set(false);
}
