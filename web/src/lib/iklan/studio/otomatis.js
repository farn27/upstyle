/** Persiapan foto untuk alur otomatis. */
import { kecilkan, olahFoto, setelanOtomatis } from './kanvas.js';
/** Foto asli dengan cahaya diratakan sedikit saja, supaya foto yang memang dibuat gelap tidak menjadi pucat. @param {HTMLCanvasElement} asli @returns {HTMLCanvasElement} */
export function cahayaAsli(asli) {
	const k = kecilkan(asli, 400), s = setelanOtomatis(/** @type {CanvasRenderingContext2D} */ (k.getContext('2d')).getImageData(0, 0, k.width, k.height).data);
	return olahFoto(asli, { cahaya: Math.round(s.cahaya * 0.35), kontras: Math.round(s.kontras * 0.5), warna: 6 }).kanvas;
}
/** Potong tengah ke perbandingan sisi tertentu, untuk klip tegak. @param {any} g @param {number} rasio lebar dibagi tinggi */
export function potongTengah(g, rasio) {
	const w = Math.min(g.width, g.height * rasio), h = w / rasio, k = document.createElement('canvas'); k.width = Math.round(w); k.height = Math.round(h);
	/** @type {CanvasRenderingContext2D} */ (k.getContext('2d')).drawImage(g, (g.width - w) / 2, (g.height - h) / 2, w, h, 0, 0, k.width, k.height); return k;
}
