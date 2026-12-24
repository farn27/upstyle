/** Dari foto menjadi bahan iklan bergerak: produk terpotong, foto berkedalaman, warna, dan naskahnya. */
import { siapkanKedalaman, siapkanProduk } from './lapisan.js';
import { potong } from './mesinPotong.js';
import { warnaProduk } from './warna.js';
/** @typedef {{ gaya: import('./gerak.js').Gaya, warna: number, ukuran: string, naskah: import('./gerak.js').Naskah, benih: number, suara: 'bawaan' | 'sendiri' | 'tanpa', musik: AudioBuffer | null, namaMusik: string, produk: import('./lapisan.js').Produk | null, foto: import('./lapisan.js').Kedalaman[], klip: import('./klip.js').Klip | null }} Gerakan */
/** @type {import('./gerak.js').Naskah} */ export const NASKAH = { kait: 'Sudah coba yang ini?', nama: '', isi: 'Lihat lebih dekat', sub: '', ajak: 'Coba sekarang', tutup: 'Pesan hari ini', harga: '', coret: '', promo: '', tombol: 'Pesan sekarang', merek: '' };
/** @param {string} merek @returns {Gerakan} */
export const gerakanBaru = (merek) => ({ gaya: 'berani', warna: 0, ukuran: '9:16', naskah: { ...NASKAH, merek }, benih: 1, suara: 'bawaan', musik: null, namaMusik: '', produk: null, foto: [], klip: null });
/** @param {HTMLCanvasElement} foto */
export async function bahanProduk(foto) { const p = await potong(foto), produk = siapkanProduk(foto, p); return { produk, dalam: siapkanKedalaman(foto, produk.kartu ? null : p) }; }
/** @param {HTMLCanvasElement} foto */
export async function bahanFoto(foto) { return siapkanKedalaman(foto, await potong(foto)); }
/** Yang benar-benar digambar. @param {Gerakan} g @returns {import('./gerak.js').Bahan} */
export function jadikanBahan(g) { const P = /** @type {import('./lapisan.js').Produk} */ (g.produk), w = warnaProduk(P.sifat, g.gaya); return { gaya: g.gaya, produk: P, foto: g.foto, klip: g.klip, warna: w[g.warna % w.length], teks: { ...g.naskah, nama: g.naskah.nama || g.naskah.merek || 'Produk pilihan', kait: g.naskah.kait || g.naskah.nama || 'Lihat ini' } }; }
/** Angka tetap dari sebuah nama, supaya tiap produk punya lagu sendiri. @param {string} s */
export const benihDari = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
/** @param {any} konsep @param {{ warna: string, aksen: string }[]} palet per gaya: berani, elegan, ceria @param {{ produk: any, asli: any, ai: any[], merek: string, tombol?: string }} o */
export function susunPoster(konsep, palet, { produk, asli, ai, merek, tombol = 'Pesan sekarang' }) {
	const harga = konsep.harga ? `Rp ${Number(konsep.harga).toLocaleString('id-ID')}` : '', f = konsep.foto, dasar = { huruf: 'Manrope', merek, harga, coret: '', tombol, produk, gambar: asli, asli, bening: false, zoom: 1, gx: 0, gy: 0, setelan: {} }, [B, E, C] = palet;
	return [
		...ai.map((x, i) => ({ ...dasar, ...B, gambar: x.gambar, asli: x.gambar, produk: null, tata: 'sampul', judul: f[i % 3].judul, sub: f[i % 3].sub, ai: i, latarAI: x.latar })),
		{ ...dasar, ...B, tata: 'raksasa', judul: konsep.nama, sub: f[0].judul === konsep.nama ? f[0].sub : f[0].judul }, { ...dasar, ...E, tata: 'jendela', judul: f[1].judul, sub: f[1].sub }, { ...dasar, ...C, tata: 'stiker', judul: f[2].judul, sub: f[2].sub },
		...(harga ? [{ ...dasar, ...B, tata: 'belah', judul: konsep.nama, sub: konsep.penutup }] : [])
	];
}
