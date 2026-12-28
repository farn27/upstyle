/// <reference types="@sveltejs/kit" />
/// <reference lib="webworker" />
/**
 * Hanya untuk kasir: halaman /finance/<unit>/pos yang pernah dibuka bisa dibuka lagi saat internet mati.
 * Didaftarkan dengan cakupan /finance/ (lihat $lib/kasirLuring.js); landing page dan toko online tidak tersentuh.
 *
 * Internet selalu didahulukan, jadi harga dan stok selalu yang terbaru selama tersambung. Halaman lain dan semua
 * permintaan data tidak pernah disimpan: laporan lama yang tampil seolah baru lebih berbahaya daripada pesan galat.
 */
import { version } from '$service-worker';

const sw = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));
const CACHE = `kasir-${version}`;
const HALAMAN_KASIR = /^\/finance\/[^/]+\/pos\/?$/;
const TUNGGU = 6000;

sw.addEventListener('install', () => sw.skipWaiting());
sw.addEventListener('activate', (e) => {
	e.waitUntil((async () => {
		for (const k of await caches.keys()) if (k.startsWith('kasir-') && k !== CACHE) await caches.delete(k);
		await sw.clients.claim(); // halaman yang terbuka diberi tahu, lalu menitipkan berkas versi barunya
	})());
});

/** Hanya halaman kasir yang utuh; halaman login hasil pengalihan bukan. @param {Response} r */
const layak = (r) => r.ok && r.type === 'basic' && !r.redirected && (r.headers.get('content-type') || '').includes('text/html');

sw.addEventListener('message', (e) => {
	const d = e.data;
	if (d?.jenis !== 'titip' || !HALAMAN_KASIR.test(String(d.halaman))) return;
	e.waitUntil((async () => {
		const c = await caches.open(CACHE);
		const berkas = (Array.isArray(d.berkas) ? d.berkas : []).filter((/** @type {any} */ u) => typeof u === 'string' && u.startsWith(sw.location.origin + '/_app/immutable/'));
		await Promise.allSettled(berkas.map(async (/** @type {string} */ u) => { if (!(await c.match(u))) await c.add(u); }));
		const r = await fetch(d.halaman, { credentials: 'same-origin', headers: { accept: 'text/html' } });
		if (layak(r)) await c.put(d.halaman, r);
	})());
});

sw.addEventListener('fetch', (e) => {
	const { request } = e;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== sw.location.origin) return;
	if (request.mode === 'navigate' && HALAMAN_KASIR.test(url.pathname)) e.respondWith(kasir(request, url));
	else if (url.pathname.startsWith('/_app/immutable/')) e.respondWith(aset(request));
});

/** @param {Request} request @param {URL} url */
async function kasir(request, url) {
	const c = await caches.open(CACHE);
	const lama = await c.match(url.pathname);
	const jaringan = fetch(request).then(async (r) => {
		if (layak(r)) await c.put(url.pathname, r.clone());
		// sesi habis, bukan pemilik lagi, atau unit dihapus → salinan lama tidak boleh bisa dibuka
		else if (r.type === 'opaqueredirect' || r.redirected || [401, 403, 404].includes(r.status)) await c.delete(url.pathname);
		return r;
	});
	if (!lama) return jaringan;
	const batas = new Promise((_, tolak) => setTimeout(() => tolak(new Error('lambat')), TUNGGU));
	try {
		const r = /** @type {Response} */ (await Promise.race([jaringan, batas]));
		return r.status >= 500 ? lama : r;
	} catch {
		jaringan.catch(() => {}); // tetap memperbarui salinan kalau jawabannya datang terlambat
		return lama;
	}
}

/** Nama berkas aset memuat sidik isinya, jadi salinan tidak pernah basi. @param {Request} request */
async function aset(request) {
	return (await caches.match(request.url)) || fetch(request);
}
