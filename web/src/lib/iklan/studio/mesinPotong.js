/** Penghubung ke pemotong produk. Modelnya baru diunduh saat pertama kali dipakai, lalu disimpan peramban. */
import { potongProduk } from './potong.js';
/** @type {Worker | null} */ let w = null; let no = 0; /** @type {Map<number, { ya: (v: Float32Array) => void, tidak: (e: Error) => void }>} */ const tunggu = new Map();
const putus = (/** @type {string} */ p) => { for (const t of tunggu.values()) t.tidak(new Error(p)); tunggu.clear(); w?.terminate(); w = null; };
/** @type {{ jalankan: (d: Float32Array, sisi: number) => Promise<Float32Array> }} */
const mesin = { jalankan(d, sisi) {
	if (!w) { w = new Worker(new URL('./mesinPotong.worker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => { const t = tunggu.get(e.data.id); tunggu.delete(e.data.id); e.data.galat ? t?.tidak(new Error(e.data.galat)) : t?.ya(e.data.o); }; w.onerror = () => putus('Pemotong produk gagal dimuat.'); }
	return new Promise((ya, tidak) => { const id = ++no, jam = setTimeout(() => putus('Pemotong produk terlalu lama.'), 60000); tunggu.set(id, { ya: (/** @type {Float32Array} */ v) => { clearTimeout(jam); ya(v); }, tidak: (/** @type {Error} */ e) => { clearTimeout(jam); tidak(e); } }); w?.postMessage({ id, d, sisi }, [d.buffer]); });
} };
/** @type {WeakMap<object, Promise<import('./potong.js').Potongan | null>>} */ const ingat = new WeakMap();
/** Potongan produk dari satu foto, atau null bila perangkatnya tidak sanggup; pemanggil lalu memakai foto utuh. @param {HTMLCanvasElement} foto */
export function potong(foto) { let j = ingat.get(foto); if (!j) { j = potongProduk(foto, mesin, 1600).catch((e) => { console.warn('[Studio] Pemotong produk:', e); ingat.delete(foto); return null; }); ingat.set(foto, j); } return j; }
