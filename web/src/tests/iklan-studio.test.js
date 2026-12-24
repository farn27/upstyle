import { describe, expect, it } from 'vitest';
import { bungkus, kontras, namaBerkas, sesuaikan, setelanOtomatis, tinta } from '../lib/iklan/studio/kanvas.js';
import { GAYA, jadwal, lamaGerak, pecah, tata } from '../lib/iklan/studio/gerak.js';
import { pandu, pulau } from '../lib/iklan/studio/potong.js';
import { benihDari, susunPoster } from '../lib/iklan/studio/siapkan.js';
import { keOklch, lengkapi, oklch, sifatProduk, warnaProduk } from '../lib/iklan/studio/warna.js';
import { lajuVideo, lamaVideo } from '../lib/iklan/studio/video.js';

/** Foto kecil: latar satu warna dengan kotak di tengah. @param {number[]} latar @param {number[]} benda */
const foto = (latar, benda, w = 40, h = 40) => { const data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = x >= 12 && x < 28 && y >= 12 && y < 28 ? benda : latar; data.set([...c, 255], (y * w + x) * 4); } return /** @type {any} */ ({ data, width: w, height: h }); };

describe('Studio Iklan', () => {
	it('pemotong produk: tepi topeng mengikuti tepi foto, dan serpihan jauh dibuang', () => {
		const w = 60, h = 60, g = new Float32Array(w * h), p = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; g[i] = x >= 20 && x < 40 ? 0.9 : 0.1; p[i] = Math.max(0, Math.min(1, x < 30 ? (x - 14) / 12 : (46 - x) / 12)); }
		const o = pandu(g, p, w, h, 6, 1e-4), di = (/** @type {number} */ x) => o[30 * w + x]; expect(di(20) - di(19)).toBeGreaterThan(0.5); expect(di(30)).toBeGreaterThan(0.9); expect(di(5)).toBeLessThan(0.1);
		const m = new Float32Array(w * h); for (let y = 10; y < 40; y++) for (let x = 10; x < 40; x++) m[y * w + x] = 1; m[55 * w + 55] = 1; expect(pulau(m, w, h)).toBeCloseTo(900 / 3600); expect(m[55 * w + 55]).toBe(0); expect(m[20 * w + 20]).toBe(1); expect(pulau(new Float32Array(w * h), w, h)).toBe(0);
	});
	it('cahaya nol tidak mengubah apa pun; nilai ekstrem tidak keluar batas', () => {
		const a = new Uint8ClampedArray([10, 120, 240, 255]); sesuaikan(a, {}); expect([...a]).toEqual([10, 120, 240, 255]); const b = new Uint8ClampedArray([60, 60, 60, 255]); sesuaikan(b, { cahaya: 40 }); expect(b[0]).toBeGreaterThan(60); expect(b[3]).toBe(255);
		const gelap = setelanOtomatis(foto([30, 30, 30], [60, 60, 60]).data), terang = setelanOtomatis(foto([240, 240, 240], [220, 220, 220]).data); expect(gelap.cahaya).toBeGreaterThan(0); expect(terang.cahaya).toBeLessThan(0); for (const s of [gelap, terang, setelanOtomatis(foto([0, 0, 0], [0, 0, 0]).data), setelanOtomatis(foto([255, 255, 255], [255, 255, 255]).data)]) for (const v of Object.values(s)) { expect(Number.isFinite(v)).toBe(true); expect(Math.abs(v)).toBeLessThanOrEqual(45); }
	});
	it('tulisan selalu terbaca di atas latar apa pun, dan tidak ada huruf yang hilang saat dibungkus', () => {
		for (const w of ['#ffffff', '#000000', '#1d4d40', '#f2c14e', '#808080', '#ff0000']) expect(kontras(w, tinta(w)), w).toBeGreaterThan(4.4);
		const c = /** @type {any} */ ({ measureText: (/** @type {string} */ t) => ({ width: t.length }) }); for (const t of ['Es teh yang tehnya benar-benar terasa', 'Supercalifragilistic', 'a\nb  c']) { const b = bungkus(c, t, 8); expect(b.every((x) => x.length <= 8)).toBe(true); expect(b.join('').replace(/\s/g, '')).toBe(t.replace(/\s/g, '')); }
	});
	it('video: lama dihitung dengan penutup, dan lajunya muat di pustaka', () => {
		const r = /** @type {any} */ ({ adegan: [{ detik: 2 }, { detik: 3 }], penutup: { aktif: true, detik: 2.5 } }); expect(lamaVideo(r)).toBe(7.5); r.penutup.aktif = false; expect(lamaVideo(r)).toBe(5);
		for (const d of [3, 10, 30, 60]) expect(((lajuVideo(d, 720 * 1280, true) + 128000) * d) / 8).toBeLessThanOrEqual(3.5 * 1024 * 1024 + 1); expect(lajuVideo(60, 720 * 1280, true)).toBeGreaterThan(300000);
	});
	it('warna iklan: diambil dari produknya, tulisannya selalu terbaca di semua rona', () => {
		const [l, , h] = keOklch(200, 40, 40); expect(l).toBeGreaterThan(0.4); expect(Math.abs(h - 27)).toBeLessThan(6); expect(oklch(2, 0.4, 30)).toMatch(/^#[0-9a-f]{6}$/); expect(sifatProduk(foto([200, 40, 40], [200, 40, 40]).data)).toMatchObject({ berwarna: true, utama: 25 }); expect(sifatProduk(new Uint8ClampedArray(0)).berwarna).toBe(false);
		for (const g of /** @type {const} */ (['berani', 'elegan', 'ceria'])) for (let r = 5; r < 360; r += 10) for (const [terang, pekat, dua] of [[0.3, 0.05, -1], [0.8, 0.03, -1], [0.55, 0.16, -1], [0.45, 0.07, (r + 60) % 360]]) for (const w of warnaProduk({ terang, pekat, berwarna: true, utama: r, dua }, g)) {
			const teks = tinta(w.ladang) === '#ffffff' ? w.muda : w.gelap, ket = `${g} ${r} ${JSON.stringify(w)}`; expect(kontras(w.ladang, teks), ket).toBeGreaterThan(3.9); expect(kontras(w.gelap, w.muda), ket).toBeGreaterThan(7); expect(kontras(w.gelap, w.aksen), ket).toBeGreaterThan(4.5);
		}
		const u = lengkapi('#1d4d40', '#f2c14e'); expect(u).toMatchObject({ ladang: '#1d4d40', aksen: '#f2c14e' }); expect(kontras(u.gelap, u.muda)).toBeGreaterThan(10);
	});
	it('iklan bergerak: adegan bersambung tanpa celah, pas di hitungan bingkai, dan cukup pendek untuk Reels', () => {
		for (const g of /** @type {const} */ (['berani', 'elegan', 'ceria'])) { const j = jadwal(g); let t = 0; for (const x of j) { expect(x.mulai).toBeCloseTo(t); t += x.lama; expect((x.mulai * 30) % 1 < 1e-6 || (x.mulai * 30) % 1 > 1 - 1e-6).toBe(true); } expect(lamaGerak(g)).toBeCloseTo(t); expect(t).toBeGreaterThan(10); expect(t).toBeLessThan(16); expect(j.length).toBe(5); expect(GAYA[g].nama).toBeTruthy(); }
	});
	it('tulisan bergerak: tidak ada kata yang hilang dan tidak keluar kotak', () => {
		const c = /** @type {any} */ ({ save() {}, restore() {}, measureText: (/** @type {string} */ t) => ({ width: t.length * 50, actualBoundingBoxAscent: 70 }) });
		for (const t of ['Haus?', 'Teh diseduh tiap pagi buat kamu', 'Paket nasi ayam geprek sambal matah jumbo', 'a b c d e f g h i j k l']) { for (const n of [1, 3]) { const b = tata(c, t, GAYA.elegan.judul, 900, 500, 300, n); expect(b.baris.flatMap((x) => x.kata.map((k) => k.t)).join(' ')).toBe(t); expect(b.w).toBeLessThanOrEqual(901); expect(b.h).toBeLessThanOrEqual(501); expect(b.baris.length).toBeLessThanOrEqual(n); } const p = pecah(t, 4); expect(p.join(' ')).toBe(t); expect(p.length).toBeLessThanOrEqual(4); expect(p.every(Boolean)).toBe(true); }
		expect(tata(c, '', GAYA.elegan.judul, 900, 500, 300).baris.flatMap((b) => b.kata)).toEqual([]);
	});
	it('paket poster: tiap desain berbeda, foto AI di depan, harga raksasa hanya bila ada harganya', () => {
		const t = [{ judul: 'a', sub: 'x' }, { judul: 'b', sub: '' }, { judul: 'c', sub: '' }], k = { nama: 'Es Teh', harga: 9000, foto: t, penutup: 'Pesan' }, p = [1, 2, 3].map((i) => ({ warna: `#00000${i}`, aksen: '#ffffff' })), o = { produk: { g: 1 }, asli: 'asli', ai: /** @type {any[]} */ ([]), merek: 'M' };
		const satu = susunPoster(k, p, o); expect(satu.map((x) => x.tata)).toEqual(['raksasa', 'jendela', 'stiker', 'belah']); expect(satu[0]).toMatchObject({ judul: 'Es Teh', sub: 'a', harga: 'Rp 9.000', warna: '#000001' }); expect(satu[1].warna).toBe('#000002');
		const ai = susunPoster({ ...k, harga: 0 }, p, { ...o, ai: [{ gambar: 'g1', latar: 'Kafe' }] }); expect(ai.map((x) => x.tata)).toEqual(['sampul', 'raksasa', 'jendela', 'stiker']); expect(ai[0]).toMatchObject({ gambar: 'g1', produk: null, judul: 'a', harga: '' }); expect(benihDari('Es Teh')).toBe(benihDari('Es Teh')); expect(benihDari('')).toBeGreaterThanOrEqual(0);
	});
	it('nama berkas aman', () => { expect(namaBerkas('../../Es Téh <Jumbo>')).toBe('es-teh-jumbo'); expect(namaBerkas('🍜')).toBe('iklan'); });
});
