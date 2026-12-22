/**
 * Mengecilkan halaman mini supaya pas dengan lebar wadahnya. Dihitung lewat --skala karena pembagian
 * satuan di dalam calc() belum didukung semua browser.
 * @param {HTMLElement} el @param {number} [lebar] lebar asli halaman di dalamnya
 */
export function skala(el, lebar = 1200) {
	const pasang = () => el.style.setProperty('--skala', String(Math.min(1, el.clientWidth / lebar)));
	const o = new ResizeObserver(pasang);
	o.observe(el); pasang();
	return { update: (/** @type {number} */ l) => { lebar = l || 1200; pasang(); }, destroy: () => o.disconnect() };
}
