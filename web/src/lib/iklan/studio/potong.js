/**
 * Pemotong produk: memisahkan produk dari latarnya di perangkat pemilik, tanpa biaya dan tanpa mengirim fotonya.
 * Model U²-Net kecil (Apache-2.0) memberi garis besar 320 piksel, lalu tepinya disempurnakan dengan mengikuti tepi foto aslinya.
 */
import { kecilkan } from './kanvas.js';

const SISI = 320;
/** @typedef {{ kanvas: HTMLCanvasElement, kotak: { x: number, y: number, w: number, h: number }, yakin: number, sentuh: { atas: boolean, bawah: boolean, kiri: boolean, kanan: boolean } }} Potongan */

/** Rata-rata kotak dengan jumlah berjalan. @param {Float32Array} a @param {number} w @param {number} h @param {number} r */
function rata(a, w, h, r) {
	const b = new Float32Array(w * h), c = new Float32Array(w * h);
	for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = -r; x < w; x++) { if (x + r < w) { s += a[y * w + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * w + x - r - 1]; n--; } if (x >= 0) b[y * w + x] = s / n; } }
	for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = -r; y < h; y++) { if (y + r < h) { s += b[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= b[(y - r - 1) * w + x]; n--; } if (y >= 0) c[y * w + x] = s / n; } }
	return c;
}
/** Penyaring terpandu: topeng kasar ditarik ke tepi yang benar-benar ada di foto. @param {Float32Array} g @param {Float32Array} p @param {number} w @param {number} h @param {number} r @param {number} e */
export function pandu(g, p, w, h, r, e) {
	const n = w * h, kali = (/** @type {Float32Array} */ a, /** @type {Float32Array} */ b) => { const c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = a[i] * b[i]; return c; };
	const mg = rata(g, w, h, r), mp = rata(p, w, h, r), gg = rata(kali(g, g), w, h, r), gp = rata(kali(g, p), w, h, r), a = new Float32Array(n), b = new Float32Array(n);
	for (let i = 0; i < n; i++) { a[i] = (gp[i] - mg[i] * mp[i]) / (gg[i] - mg[i] * mg[i] + e); b[i] = mp[i] - a[i] * mg[i]; }
	const ma = rata(a, w, h, r), mb = rata(b, w, h, r), o = new Float32Array(n);
	for (let i = 0; i < n; i++) o[i] = Math.max(0, Math.min(1, ma[i] * g[i] + mb[i]));
	return o;
}
/** Buang pulau kecil yang bukan bagian produk. @param {Float32Array} m @param {number} w @param {number} h */
export function pulau(m, w, h) {
	const n = w * h, cap = new Int32Array(n), antre = new Int32Array(n); let id = 0; /** @type {number[]} */ const luas = [0];
	for (let s = 0; s < n; s++) { if (cap[s] || m[s] < 0.4) continue; id++; let a = 0, b = 0, l = 0; antre[b++] = s; cap[s] = id; while (a < b) { const p = antre[a++], x = p % w; l++; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < n && !cap[q] && m[q] >= 0.4) { cap[q] = id; antre[b++] = q; } } luas.push(l); }
	const besar = Math.max(...luas); for (let i = 0; i < n; i++) if (cap[i] && luas[cap[i]] < besar * 0.06) m[i] = 0;
	return id ? besar / n : 0;
}

/** @param {any} foto @param {{ jalankan: (d: Float32Array, sisi: number) => Promise<Float32Array> }} mesin @param {number} [maks] @returns {Promise<Potongan>} */
export async function potongProduk(foto, mesin, maks = 1400) {
	const c = kecilkan(foto, maks), W = c.width, H = c.height, k = document.createElement('canvas'); k.width = k.height = SISI;
	const kx = /** @type {CanvasRenderingContext2D} */ (k.getContext('2d', { willReadFrequently: true })); kx.imageSmoothingQuality = 'high'; kx.drawImage(c, 0, 0, SISI, SISI);
	const d = kx.getImageData(0, 0, SISI, SISI).data, n = SISI * SISI, masuk = new Float32Array(3 * n); let maksimum = 1; for (let i = 0; i < n * 4; i++) if (i % 4 < 3 && d[i] > maksimum) maksimum = d[i];
	for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) masuk[j * n + i] = (d[i * 4 + j] / maksimum - [0.485, 0.456, 0.406][j]) / [0.229, 0.224, 0.225][j];
	const kasar = await mesin.jalankan(masuk, SISI); let a = Infinity, b = -Infinity; for (let i = 0; i < n; i++) { if (kasar[i] < a) a = kasar[i]; if (kasar[i] > b) b = kasar[i]; }
	const m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = (kasar[i] - a) / (b - a || 1);
	const bagian = pulau(m, SISI, SISI);
	// Topeng kasar dibesarkan halus lewat kanvas, lalu dipandu foto pada ukuran penuh
	const im = kx.createImageData(SISI, SISI); for (let i = 0; i < n; i++) { im.data[i * 4] = Math.round(m[i] * 255); im.data[i * 4 + 3] = 255; } kx.putImageData(im, 0, 0);
	const t = document.createElement('canvas'); t.width = W; t.height = H; const tx = /** @type {CanvasRenderingContext2D} */ (t.getContext('2d', { willReadFrequently: true })); tx.imageSmoothingQuality = 'high'; tx.drawImage(k, 0, 0, W, H);
	const md = tx.getImageData(0, 0, W, H).data, x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true })), px = x.getImageData(0, 0, W, H), g = new Float32Array(W * H), p = new Float32Array(W * H);
	for (let i = 0; i < W * H; i++) { g[i] = (0.299 * px.data[i * 4] + 0.587 * px.data[i * 4 + 1] + 0.114 * px.data[i * 4 + 2]) / 255; p[i] = md[i * 4] / 255; }
	const r = Math.max(3, Math.round(Math.max(W, H) / 170)), h = pandu(g, p, W, H, r, 1e-4); let x0 = W, y0 = H, x1 = -1, y1 = -1, isi = 0, ragu = 0;
	for (let i = 0; i < W * H; i++) { const v = Math.max(0, Math.min(1, (h[i] - 0.32) / 0.42)), s = v * v * (3 - 2 * v); px.data[i * 4 + 3] = Math.round(s * 255); if (s > 0.5) { isi++; const u = i % W, q = (i / W) | 0; if (u < x0) x0 = u; if (u > x1) x1 = u; if (q < y0) y0 = q; if (q > y1) y1 = q; } if (p[i] > 0.25 && p[i] < 0.75) ragu++; }
	x.putImageData(px, 0, 0);
	if (x1 < x0) return { kanvas: c, kotak: { x: 0, y: 0, w: W, h: H }, yakin: 0, sentuh: { atas: true, bawah: true, kiri: true, kanan: true } };
	const luas = isi / (W * H), tepi = Math.round(Math.max(W, H) * 0.008);
	return { kanvas: c, kotak: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, yakin: luas < 0.03 || luas > 0.9 || bagian < 0.02 ? 0 : Math.max(0, 1 - (ragu / isi) * 1.6), sentuh: { atas: y0 <= tepi, bawah: y1 >= H - 1 - tepi, kiri: x0 <= tepi, kanan: x1 >= W - 1 - tepi } };
}
