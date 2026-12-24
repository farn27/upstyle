/** Dari konsep AI dan foto menjadi tiga desain iklan dan satu rancangan video. Tanpa akses jaringan, jadi mudah diuji. */
import { PALET, buangLatar, kecilkan, olahFoto, setelanOtomatis } from './kanvas.js';

const hsl = (/** @type {number} */ r, /** @type {number} */ g, /** @type {number} */ b) => { const a = Math.max(r, g, b), i = Math.min(r, g, b), d = a - i, t = (a + i) / 510; return { h: !d ? 0 : ((a === r ? (g - b) / d : a === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360, s: !d ? 0 : d / (255 * (1 - Math.abs(2 * t - 1))), l: t }; };
const heks = (/** @type {string} */ w) => /** @type {[number, number, number]} */ ([1, 3, 5].map((i) => parseInt(w.slice(i, i + 2), 16)));
/** Palet yang paling dekat dengan warna dominan foto; foto tanpa warna yang jelas memakai palet netral. @param {Uint8ClampedArray} d @returns {string[]} */
export function paletDari(d) {
	const w = new Float64Array(36); let berat = 0, n = 0;
	for (let i = 0; i < d.length; i += 16) { if (d[i + 3] < 128) continue; n++; const x = hsl(d[i], d[i + 1], d[i + 2]); if (x.s < 0.25 || x.l < 0.12 || x.l > 0.9) continue; w[Math.floor(x.h / 10) % 36] += x.s; berat += x.s; }
	if (!n || berat / n < 0.05) return PALET[5];
	let p = 0, isi = -1; for (let i = 0; i < 36; i++) { const v = w[(i + 35) % 36] + w[i] + w[(i + 1) % 36]; if (v > isi) { isi = v; p = i; } }
	const h = p * 10 + 5, jauh = (/** @type {string} */ c) => { const x = hsl(...heks(c)); const b = Math.abs(x.h - h) % 360; return x.s < 0.12 ? 180 : Math.min(b, 360 - b); };
	return PALET.map((q) => ({ q, j: Math.min(jauh(q[0]), jauh(q[1]) + 12) })).sort((a, b) => a.j - b.j)[0].q;
}

/**
 * Foto asli tanpa AI: cahaya diratakan, dan latarnya dibuang hanya bila memang polos.
 * @param {HTMLCanvasElement} asli
 */
export function rapikanAsli(asli) {
	const k = kecilkan(asli, 400), im = /** @type {CanvasRenderingContext2D} */ (k.getContext('2d')).getImageData(0, 0, k.width, k.height), s = setelanOtomatis(im.data), bagian = buangLatar(im, 22), polos = bagian > 0.25 && bagian < 0.9;
	const h = olahFoto(asli, { ...s, buang: polos, toleransi: 22 }), bening = polos && h.dibuang > 0.25 && h.dibuang < 0.9;
	return { gambar: bening || !polos ? h.kanvas : olahFoto(asli, s).kanvas, bening, asli, setelan: { cahaya: s.cahaya, kontras: s.kontras, jenuh: s.warna, buang: bening } };
}

/** @typedef {{ gambar: any, bening: boolean, asli: any, setelan: Record<string, any> }} Bahan */
/**
 * @param {any} konsep @param {Bahan[]} bahan @param {{ merek: string, palet: string[], tombol?: string }} o
 * @returns {{ foto: any[], video: any }}
 */
export function susunPaket(konsep, bahan, { merek, palet, tombol = 'Pesan sekarang' }) {
	const harga = konsep.harga ? `Rp ${Number(konsep.harga).toLocaleString('id-ID')}` : '', gaya = { warna: palet[0], aksen: palet[1], huruf: 'Manrope', merek }, b = (/** @type {number} */ i) => bahan[i % bahan.length];
	const foto = konsep.foto.map((/** @type {any} */ t, /** @type {number} */ i) => ({ ...gaya, ...b(i), tata: (b(i).bening ? ['sorot', 'promo', 'panel'] : ['penuh', 'panel', 'majalah'])[i % 3], judul: t.judul, sub: t.sub, harga, coret: '', tombol, zoom: 1, gx: 0, gy: 0 }));
	// Foto yang dipakai dua kali diperbesar, supaya terasa seperti potret dekat dan bukan pengulangan
	const adegan = konsep.video.map((/** @type {any} */ t, /** @type {number} */ i) => ({ gambar: b(i).gambar, bening: b(i).bening, judul: t.judul, sub: t.sub, detik: 2.6, zoom: b(i).bening ? 1 : [1, 1.4, 1.75][Math.floor(i / bahan.length)] || 1 }));
	return { foto, video: { ...gaya, tata: b(0).bening ? 'sorot' : 'penuh', alih: 'halus', musik: null, keras: 0.6, adegan, penutup: { aktif: true, judul: konsep.penutup, sub: '', harga, coret: '', tombol, detik: 2.6, gambar: b(0).gambar } } };
}
/** Potong tengah ke perbandingan sisi tertentu, untuk klip tegak. @param {any} g @param {number} rasio lebar dibagi tinggi */
export function potongTengah(g, rasio) {
	const w = Math.min(g.width, g.height * rasio), h = w / rasio, k = document.createElement('canvas'); k.width = Math.round(w); k.height = Math.round(h);
	/** @type {CanvasRenderingContext2D} */ (k.getContext('2d')).drawImage(g, (g.width - w) / 2, (g.height - h) / 2, w, h, 0, 0, k.width, k.height); return k;
}
