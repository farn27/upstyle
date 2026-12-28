/**
 * Halaman kasir yang pernah dibuka tetap bisa dibuka lagi tanpa internet (service worker: src/service-worker.js).
 * Aplikasi desktop punya caranya sendiri, jadi tidak dipasang di sana.
 */
import { dev } from '$app/environment';
import { isTauri } from '$lib/tauri.js';

const bisa = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !isTauri();

/** Dipanggil halaman kasir. @returns {() => void} */
export function siapkanLuring() {
	if (!bisa()) return () => {};
	const titip = () => {
		if (!navigator.onLine) return;
		// semua berkas yang dipakai halaman ini, termasuk yang dimuat belakangan
		const berkas = [...new Set([...performance.getEntriesByType('resource').map((r) => r.name), ...[...document.querySelectorAll('link[href],script[src]')].map((e) => /** @type {any} */ (e).href || /** @type {any} */ (e).src)])]
			.filter((u) => u.startsWith(location.origin + '/_app/immutable/'));
		navigator.serviceWorker.controller?.postMessage({ jenis: 'titip', halaman: location.pathname, berkas });
	};
	/** @type {any} */
	let tunda;
	const mulai = () => { clearTimeout(tunda); tunda = setTimeout(titip, 2500); }; // tunggu berkas susulan selesai
	navigator.serviceWorker.addEventListener('controllerchange', mulai);
	navigator.serviceWorker
		.register('/service-worker.js', { scope: '/finance/', type: dev ? 'module' : 'classic' })
		.then(() => { if (navigator.serviceWorker.controller) mulai(); })
		.catch((e) => console.warn('[kasir] mode tanpa internet tidak aktif', e));
	return () => {
		clearTimeout(tunda);
		navigator.serviceWorker.removeEventListener('controllerchange', mulai);
	};
}

/** Saat keluar akun: halaman kasir yang tersimpan berisi data usaha, jadi dibuang. Penjualan yang belum terkirim tetap aman. */
export async function lupakanLuring() {
	if (typeof caches === 'undefined') return;
	for (const k of await caches.keys()) if (k.startsWith('kasir-')) await caches.delete(k);
}
