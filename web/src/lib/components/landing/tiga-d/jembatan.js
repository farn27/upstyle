/**
 * jembatan.js — penghubung halaman ↔ mesin 3D.
 * Mesin dijalankan di Web Worker bila didukung (Chrome, Edge, Firefox, Safari baru); kalau tidak, mesin yang
 * sama jalan di halaman. Di sini hanya ada pendengar pasif yang meneruskan sentuhan dan posisi, tidak ada gambar.
 */
import { buatAtlas } from './atlas.js';

/** @type {(d: any, pindah?: Transferable[]) => void} */ let kirim = () => {};
/** @type {Map<number, any>} */ const semua = new Map();
let nomor = 0, diPekerja = false;
/** @type {Promise<boolean> | null} */ let janji = null;

const terima = (/** @type {any} */ d) => {
	const p = semua.get(d.id); if (!p) return;
	if (d.j === 'siap') p.el.classList.add('siap');
	else if (d.j === 'kabar') p.kabar?.[d.nama]?.(d.nilai);
};

async function mulai() {
	const nav = /** @type {any} */ (navigator);
	await Promise.race([document.fonts?.load('600 40px Manrope').catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
	const a = buatAtlas(), hening = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const pesan = {
		j: 'mulai', hening, rapat: devicePixelRatio || 1, hemat: !!nav.connection?.saveData, ram: nav.deviceMemory || 8, inti: nav.hardwareConcurrency || 8,
		atlas: { gambar: await createImageBitmap(a.kanvas, { premultiplyAlpha: 'premultiply' }), kertas: await createImageBitmap(a.kertas), petak: a.petak }
	};
	let siap = false;
	if (typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype) {
		siap = await new Promise((selesai) => {
			try {
				const w = new Worker(new URL('./pekerja.js', import.meta.url), { type: 'module' });
				w.onmessage = (e) => { if (e.data.j === 'ok' || e.data.j === 'gagal') { if (e.data.j === 'gagal') w.terminate(); selesai(e.data.j === 'ok'); } else terima(e.data); };
				w.onerror = () => { w.terminate(); selesai(false); };
				kirim = (d, pindah = []) => w.postMessage(d, pindah);
				kirim(pesan);
			} catch { selesai(false); }
		});
		diPekerja = siap;
	}
	if (!siap) {
		const m = await import('./mesin.js');
		siap = await new Promise((selesai) => m.terima({ ...pesan, kanvas: document.createElement('canvas') }, (/** @type {any} */ d) => (d.j === 'ok' || d.j === 'gagal' ? selesai(d.j === 'ok') : terima(d))));
		kirim = (d) => m.terima(d);
	}
	if (siap && !hening) dengarkan();
	return siap;
}

function dengarkan() {
	/** @type {[number, number] | null} */ let kursor = null;
	let antre = false, y = scrollY, dy = 0, berubah = false;
	const tampak = () => [...semua.values()].filter((p) => p.tampak);
	const teruskan = () => {
		antre = false;
		const t = tampak(); if (!t.length) { dy = 0; return; }
		if (berubah || (kursor && dy)) kirim({ j: 'kursor', k: kursor, r: kursor ? t.map((p) => { const r = p.el.getBoundingClientRect(); return [p.id, r.left, r.top]; }) : [] });
		if (dy) kirim({ j: 'gulir', dy });
		dy = 0; berubah = false;
	};
	const nanti = () => { if (!antre) { antre = true; requestAnimationFrame(teruskan); } };
	const pasang = (/** @type {[number, number] | null} */ k) => { if (k || kursor) { kursor = k; berubah = true; nanti(); } };
	addEventListener('pointermove', (e) => pasang([e.clientX, e.clientY]), { passive: true });
	for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (/** @type {PointerEvent} */ (e).pointerType !== 'mouse') pasang(null); }, { passive: true });
	document.documentElement.addEventListener('pointerleave', () => pasang(null));
	addEventListener('scroll', () => { dy += scrollY - y; y = scrollY; nanti(); }, { passive: true });
	// memiringkan HP ikut menggerakkan kamera (Android; iOS butuh izin sehingga dilewati)
	if (matchMedia('(pointer: coarse)').matches && typeof DeviceOrientationEvent !== 'undefined' && !(/** @type {any} */ (DeviceOrientationEvent).requestPermission)) {
		/** @type {number[] | null} */ let dasar = null; let lalu = [0, 0];
		const jepit = (/** @type {number} */ x) => Math.max(-1, Math.min(1, x));
		addEventListener('deviceorientation', (e) => {
			if (e.gamma == null || e.beta == null) return;
			dasar ??= [e.gamma, e.beta];
			dasar[0] += (e.gamma - dasar[0]) * 0.01; dasar[1] += (e.beta - dasar[1]) * 0.01;
			const m = [jepit((e.gamma - dasar[0]) / 25), jepit((e.beta - dasar[1]) / 25)];
			if (Math.abs(m[0] - lalu[0]) + Math.abs(m[1] - lalu[1]) > 0.04) { lalu = m; if (tampak().length) kirim({ j: 'miring', m }); }
		}, { passive: true });
	}
}

/**
 * Pasang satu adegan pada elemen.
 * @param {HTMLElement} el @param {HTMLCanvasElement} kanvas @param {string} adegan @param {any} opsi @param {Record<string, (nilai: any) => void>} kabar
 */
export async function pasang(el, kanvas, adegan, opsi, kabar) {
	if (!(await (janji ??= mulai()))) return null;
	const id = ++nomor, r = el.getBoundingClientRect(), p = { id, el, kabar, tampak: false };
	semua.set(id, p);
	const k = /** @type {any} */ (diPekerja ? kanvas.transferControlToOffscreen() : kanvas);
	kirim({ j: 'tambah', id, adegan, opsi, kanvas: k, w: el.clientWidth, h: el.clientHeight, tampak: r.top < innerHeight && r.bottom > 0 }, diPekerja ? [k] : []);
	const ro = new ResizeObserver(() => kirim({ j: 'ukur', id, w: el.clientWidth, h: el.clientHeight })); ro.observe(el);
	const io = new IntersectionObserver(([e]) => {
		p.tampak = e.isIntersecting;
		kirim({ j: 'tampak', id, ya: e.isIntersecting, masuk: e.intersectionRatio > 0.2 || e.intersectionRect.height > innerHeight * 0.3 });
	}, { threshold: [0, 0.22] });
	io.observe(el);

	let x0 = 0, tahan = false, jauh = false;
	const turun = (/** @type {PointerEvent} */ e) => { x0 = e.clientX; tahan = true; jauh = false; };
	const gerak = (/** @type {PointerEvent} */ e) => {
		if (!tahan) return;
		if (!jauh && Math.abs(e.clientX - x0) > 6) { jauh = true; if (el.dataset.geser) kirim({ j: 'tahan', id }); }
		if (jauh && el.dataset.geser) kirim({ j: 'geser', id, dx: (e.clientX - x0) / el.clientWidth });
	};
	const lepas = () => { if (tahan && jauh && el.dataset.geser) kirim({ j: 'lepas', id, jauh }); tahan = false; };
	const ketuk = (/** @type {MouseEvent} */ e) => { if (!jauh) { const q = el.getBoundingClientRect(); kirim({ j: 'ketuk', id, x: e.clientX - q.left, y: e.clientY - q.top }); } };
	el.addEventListener('pointerdown', turun, { passive: true }); el.addEventListener('click', ketuk);
	addEventListener('pointermove', gerak, { passive: true }); addEventListener('pointerup', lepas, { passive: true }); addEventListener('pointercancel', lepas, { passive: true });
	return {
		setel: (/** @type {any} */ isi) => kirim({ j: 'setel', id, isi }),
		panggil: (/** @type {string} */ nama, /** @type {any} */ nilai) => kirim({ j: 'panggil', id, nama, nilai }),
		hancur() {
			ro.disconnect(); io.disconnect(); semua.delete(id); kirim({ j: 'buang', id });
			removeEventListener('pointermove', gerak); removeEventListener('pointerup', lepas); removeEventListener('pointercancel', lepas);
		}
	};
}
