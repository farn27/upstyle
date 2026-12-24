import { describe, expect, it } from 'vitest';
import { buangLatar, bungkus, kontras, namaBerkas, sesuaikan, setelanOtomatis, tinta } from '../lib/iklan/studio/kanvas.js';
import { lajuVideo, lamaVideo } from '../lib/iklan/studio/video.js';

/** Foto kecil: latar satu warna dengan kotak di tengah. @param {number[]} latar @param {number[]} benda */
const foto = (latar, benda, w = 40, h = 40) => { const data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = x >= 12 && x < 28 && y >= 12 && y < 28 ? benda : latar; data.set([...c, 255], (y * w + x) * 4); } return /** @type {any} */ ({ data, width: w, height: h }); };
const bening = (/** @type {any} */ f, /** @type {number} */ x, /** @type {number} */ y) => f.data[(y * f.width + x) * 4 + 3];

describe('Studio Iklan', () => {
	it('hapus latar: hanya latar yang tersambung ke tepi, bukan bagian produk yang warnanya sama', () => {
		const f = foto([250, 250, 250], [200, 40, 40]); for (let y = 18; y < 22; y++) for (let x = 18; x < 22; x++) f.data.set([250, 250, 250, 255], (y * 40 + x) * 4); // label putih di kemasan
		const n = buangLatar(f, 22); expect(n).toBeCloseTo(1 - 256 / 1600, 2); expect(bening(f, 0, 0)).toBe(0); expect(bening(f, 15, 15)).toBe(255); expect(bening(f, 20, 20)).toBe(255);
	});
	it('latar ramai tidak dirusak: bagian yang terbuang tetap kecil', () => { const f = foto([0, 0, 0], [0, 0, 0]); for (let i = 0; i < 1600; i++) f.data.set([(i * 97) % 256, (i * 57) % 256, (i * 31) % 256, 255], i * 4); expect(buangLatar(f, 22)).toBeLessThan(0.08); });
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
	it('nama berkas aman', () => { expect(namaBerkas('../../Es Téh <Jumbo>')).toBe('es-teh-jumbo'); expect(namaBerkas('🍜')).toBe('iklan'); });
});
