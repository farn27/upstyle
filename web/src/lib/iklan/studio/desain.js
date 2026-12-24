/** Satu pintu untuk semua desain foto: tata letak dasar dan poster dari produk terpotong. */
import { gambarIklan, siapkanHuruf } from './kanvas.js';
import { siapkanHurufGerak } from './huruf.js';
import { adaPoster, gambarPoster } from './poster.js';
import { lengkapi } from './warna.js';
/** @param {CanvasRenderingContext2D} c @param {number} W @param {number} H @param {any} o */
export const gambarDesain = (c, W, H, o) => (adaPoster(o.tata) ? gambarPoster(c, W, H, { ...o, produk: o.produk || null, foto: o.gambar, warna: lengkapi(o.warna, o.aksen), sub: o.sub || '', harga: o.harga || '', coret: o.coret || '', tombol: o.tombol || '', merek: o.merek || '', judul: o.judul || o.merek || '' }) : gambarIklan(c, W, H, o));
/** @param {any} o */
export const siapkanDesain = (o) => Promise.all([siapkanHuruf(o.huruf), adaPoster(o.tata) ? siapkanHurufGerak() : null]);
