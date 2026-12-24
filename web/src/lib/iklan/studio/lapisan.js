/** Bahan gerak yang disiapkan sekali: produk terpotong, bayangannya, dan latar foto yang sudah ditambal di belakang produk. */
import { sifatProduk } from './warna.js';
/** @param {number} w @param {number} h */
export const kanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** @param {HTMLCanvasElement} c @param {boolean} [baca] */
export const pena = (c, baca = false) => { const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: baca })); x.imageSmoothingQuality = 'high'; return x; };
/** Buram tanpa `filter` (belum ada di Safari): diperkecil dan dibesarkan bertahap. @param {HTMLCanvasElement} g @param {number} kuat piksel @param {number} [w] @param {number} [h] */
export function buram(g, kuat, w = g.width, h = g.height) {
	let a = g; const s = Math.max(4, Math.min(w, h) / Math.max(1, kuat)), t = Math.min(1, s / Math.min(g.width, g.height));
	while (a.width * 0.5 > g.width * t && a.height * 0.5 > 4) { const b = kanvas(a.width / 2, a.height / 2); pena(b).drawImage(a, 0, 0, b.width, b.height); a = b; }
	for (let i = 0; i < 2; i++) { const b = kanvas(a.width, a.height), x = pena(b); x.globalAlpha = 1 / 9; x.globalCompositeOperation = 'lighter'; for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) x.drawImage(a, dx, dy); a = b; }
	while (a.width < w) { const n = Math.min(w, a.width * 2), b = kanvas(n, (n * h) / w); pena(b).drawImage(a, 0, 0, b.width, b.height); a = b; if (n === w) break; }
	return a;
}
/** Warna satu bentuk diganti rata. @param {HTMLCanvasElement} g @param {string} w */
export function siluet(g, w) { const c = kanvas(g.width, g.height), x = pena(c); x.drawImage(g, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = w; x.fillRect(0, 0, c.width, c.height); return c; }

/** Lubang bekas produk ditambal dari sekelilingnya (tarik-dorong), supaya produk bisa bergeser tanpa meninggalkan bayangan dirinya. @param {HTMLCanvasElement} foto @param {HTMLCanvasElement} potong */
export function tambalLatar(foto, potong) {
	const w = 256, h = Math.max(8, Math.round((w * foto.height) / foto.width)), a = kanvas(w, h), m = kanvas(w, h), ax = pena(a, true), mx = pena(m, true); ax.drawImage(foto, 0, 0, w, h);
	const s = Math.max(3, Math.round(w / 42)), gelap = siluet(potong, '#000'); for (let i = 0; i < 12; i++) mx.drawImage(gelap, Math.cos((i * Math.PI) / 6) * s, Math.sin((i * Math.PI) / 6) * s, w, h); mx.drawImage(gelap, 0, 0, w, h);
	const im = ax.getImageData(0, 0, w, h), al = mx.getImageData(0, 0, w, h).data; /** @type {{ w: number, h: number, d: Float32Array }[]} */ const tingkat = [{ w, h, d: new Float32Array(w * h * 4) }];
	for (let i = 0; i < w * h; i++) { const b = al[i * 4 + 3] > 40 ? 0 : 1; for (let k = 0; k < 3; k++) tingkat[0].d[i * 4 + k] = im.data[i * 4 + k] * b; tingkat[0].d[i * 4 + 3] = b; }
	while (tingkat[tingkat.length - 1].w > 1 || tingkat[tingkat.length - 1].h > 1) { const p = tingkat[tingkat.length - 1], W = Math.ceil(p.w / 2), H = Math.ceil(p.h / 2), d = new Float32Array(W * H * 4); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4, j = ((y >> 1) * W + (x >> 1)) * 4; for (let k = 0; k < 4; k++) d[j + k] += p.d[i + k]; } for (let i = 0; i < W * H; i++) { const b = d[i * 4 + 3]; if (b > 1) for (let k = 0; k < 4; k++) d[i * 4 + k] /= b; } tingkat.push({ w: W, h: H, d }); }
	for (let n = tingkat.length - 2; n >= 0; n--) { const p = tingkat[n], q = tingkat[n + 1]; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4, b = p.d[i + 3]; if (b >= 1) continue; const u = Math.max(0, Math.min(q.w - 1, x / 2 - 0.25)), v = Math.max(0, Math.min(q.h - 1, y / 2 - 0.25)), x0 = Math.floor(u), y0 = Math.floor(v), x1 = Math.min(q.w - 1, x0 + 1), y1 = Math.min(q.h - 1, y0 + 1), fx = u - x0, fy = v - y0; for (let k = 0; k < 3; k++) { const e = (q.d[(y0 * q.w + x0) * 4 + k] * (1 - fx) + q.d[(y0 * q.w + x1) * 4 + k] * fx) * (1 - fy) + (q.d[(y1 * q.w + x0) * 4 + k] * (1 - fx) + q.d[(y1 * q.w + x1) * 4 + k] * fx) * fy; p.d[i + k] += (1 - b) * e; } p.d[i + 3] = 1; } }
	for (let i = 0; i < w * h; i++) { for (let k = 0; k < 3; k++) im.data[i * 4 + k] = tingkat[0].d[i * 4 + k]; im.data[i * 4 + 3] = 255; } ax.putImageData(im, 0, 0);
	const W = Math.min(1080, foto.width), H = Math.round((W * foto.height) / foto.width), hasil = kanvas(W, H), x = pena(hasil), topeng = buram(m, 3), isi = kanvas(W, H), ix = pena(isi);
	for (let i = 0; i < 2; i++) ix.drawImage(topeng, 0, 0, W, H); ix.globalCompositeOperation = 'source-in'; ix.drawImage(buram(a, 2), 0, 0, W, H); x.drawImage(foto, 0, 0, W, H); x.drawImage(isi, 0, 0); return hasil;
}
/** @typedef {{ g: HTMLCanvasElement, w: number, h: number, rasio: number, bayang: HTMLCanvasElement, gelap: HTMLCanvasElement, nempel: boolean, kartu: boolean, sifat: ReturnType<typeof sifatProduk> }} Produk */
/** @typedef {{ foto: HTMLCanvasElement, latar: HTMLCanvasElement | null, depan: HTMLCanvasElement | null, pusat: { x: number, y: number } }} Kedalaman */

/** Produk siap bergerak. Bila potongannya tidak meyakinkan, fotonya dipakai utuh sebagai kartu. @param {HTMLCanvasElement} foto @param {import('./potong.js').Potongan | null} p @returns {Produk} */
export function siapkanProduk(foto, p) {
	const t = p?.sentuh, baik = !!p && p.yakin >= 0.45 && !(t?.kiri && t?.kanan) && !(t?.atas && t?.bawah) && !t?.atas; let g;
	if (baik && p) { const { x, y, w, h } = p.kotak, s = Math.min(1, 1300 / Math.max(w, h)); g = kanvas(w * s, h * s); pena(g).drawImage(p.kanvas, x, y, w, h, 0, 0, g.width, g.height); }
	else { const r = 0.8, w = Math.min(foto.width, foto.height * r), h = w / r, s = Math.min(1, 1200 / h), pusat = p && p.yakin > 0 ? Math.max(w / 2, Math.min(foto.width - w / 2, p.kotak.x + p.kotak.w / 2)) : foto.width / 2; g = kanvas(w * s, h * s); const x = pena(g); x.beginPath(); x.roundRect(0, 0, g.width, g.height, g.width * 0.045); x.clip(); x.drawImage(foto, pusat - w / 2, (foto.height - h) / 2, w, h, 0, 0, g.width, g.height); }
	const kecil = kanvas(160, (160 * g.height) / g.width); pena(kecil, true).drawImage(g, 0, 0, kecil.width, kecil.height); const sifat = sifatProduk(pena(kecil, true).getImageData(0, 0, kecil.width, kecil.height).data);
	const lapang = kanvas(g.width * 1.4, g.height * 1.4); pena(lapang).drawImage(siluet(g, '#000'), g.width * 0.2, g.height * 0.2); return { g, w: g.width, h: g.height, rasio: g.width / g.height, bayang: buram(lapang, 34, 420, (420 * g.height) / g.width), gelap: siluet(g, '#000'), nempel: baik && !!t?.bawah, kartu: !baik, sifat };
}
/** @param {HTMLCanvasElement} foto @param {import('./potong.js').Potongan | null} p @returns {Kedalaman} */
export function siapkanKedalaman(foto, p) {
	if (!p || p.yakin < 0.45) return { foto, latar: null, depan: null, pusat: { x: 0.5, y: 0.5 } };
	return { foto, latar: tambalLatar(foto, p.kanvas), depan: p.kanvas, pusat: { x: (p.kotak.x + p.kotak.w / 2) / p.kanvas.width, y: (p.kotak.y + p.kotak.h / 2) / p.kanvas.height } };
}
