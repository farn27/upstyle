// @ts-nocheck — kode numerik/WebGL, tipe tidak dirinci
/** barang.js — semua benda 3D landing page, dirakit dari bentuk dasar. Alas di y = 0, muka menghadap +z. */
import { Jala } from './jala.js';

export const W = {
	indigo: '#5a45ff', nila: '#2f1fa8', mangga: '#ffc62e', jingga: '#ff9a1f', bata: '#ff5a3c', putih: '#fffdf8', krem: '#ffe8c4', mint: '#35cfa2',
	tinta: '#2a2060', coklat: '#8a4b2a', kopi: '#c98a55', langit: '#7cc8ff', jambu: '#ff9ec4', kardus: '#e0a566', lakban: '#f5cf9c', abu: '#d9d4ec', teh: '#d9711c', daun: '#2fae6e'
};
const PI = Math.PI;
const busur = (r, a0, a1, n, x = 0, y = 0, z = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; });

/** Kios beratap belang; dipakai di pembuka dan paket Pro. */
function kios(j, papan = 'papan') {
	j.kotak(2.5, 0.12, 1.5, W.abu, { y: 0.06, r: 0.04, n: 1 });
	j.kotak(2.3, 0.82, 0.62, W.putih, { y: 0.53, z: 0.42, r: 0.05, n: 1 });
	for (let i = 0; i < 5; i++) j.kotak(0.3, 0.56, 0.04, i % 2 ? W.mangga : W.bata, { x: -0.84 + i * 0.42, y: 0.5, z: 0.74, r: 0.02, n: 1 });
	j.kotak(2.46, 0.1, 0.78, W.krem, { y: 0.98, z: 0.44, r: 0.04, n: 1 });
	j.kotak(2.3, 1.9, 0.1, W.krem, { y: 1.05, z: -0.6, r: 0.03, n: 1 });
	for (const s of [-1, 1]) { j.kotak(0.1, 1.95, 0.1, W.putih, { x: s * 1.12, y: 1.05, z: 0.66, r: 0.03, n: 1 }); j.kotak(0.08, 1.9, 1.2, W.krem, { x: s * 1.13, y: 1.05, z: 0, r: 0.03, n: 1 }); }
	j.kotak(2.1, 0.06, 0.3, W.putih, { y: 1.5, z: -0.42, r: 0.02, n: 1 });
	[W.bata, W.mint, W.mangga, W.langit, W.jambu].forEach((w, i) => j.putar([[0, 0], [0.12, 0], [0.12, 0.24], [0.07, 0.3], [0.07, 0.34], [0, 0.34]], w, { x: -0.8 + i * 0.4, y: 1.53, z: -0.42, seg: 10 }));
	const n = 7, l = 2.8 / n;
	for (let i = 0; i < n; i++) {
		const w = i % 2 ? W.putih : W.bata, x = -1.4 + l * (i + 0.5);
		j.kotak(l, 0.07, 1.62, w, { x, y: 2.24, z: 0.16, rx: 0.34, r: 0.02, n: 1 });
		j.putar([[0, -0.03], [l / 2, -0.03], [l / 2, 0.03], [0, 0.03]], w, { x, y: 1.95, z: 0.945, rx: PI / 2, seg: 14 });
	}
	j.kotak(1.7, 0.42, 0.1, W.tinta, { y: 2.66, z: 0.1, r: 0.08 });
	j.tempel(papan, 1.5, 0.36, { y: 2.66, z: 0.157 });
	return j;
}
const roda = (j, x, z, r = 0.26) => { j.putar([[0, -0.09], [r - 0.04, -0.09], [r, -0.05], [r, 0.05], [r - 0.04, 0.09], [r * 0.55, 0.09, W.abu], [r * 0.5, 0.12, W.abu], [0, 0.12]], W.tinta, { x, y: r, z, rx: z > 0 ? PI / 2 : -PI / 2, seg: 16 }); };
const panah = (x, y, s) => [[0, 1], [0.62, 0.3], [0.24, 0.3], [0.24, -0.8], [-0.24, -0.8], [-0.24, 0.3], [-0.62, 0.3]].map(([a, b]) => [x + a * s, y + b * s]);

/** @type {Record<string, () => Jala>} */
export const MODEL = {
	kios: () => kios(new Jala()),
	kopi: () => new Jala()
		.putar([[0, 0], [0.27, 0], [0.29, 0.03], [0.32, 0.3, W.bata], [0.375, 0.32, W.bata], [0.4, 0.66, W.bata], [0.375, 0.68], [0.41, 0.92], [0.44, 0.93, W.tinta], [0.44, 1.0, W.tinta], [0.4, 1.03, W.tinta], [0.37, 1.13, W.tinta], [0.32, 1.13, W.tinta], [0.3, 1.09, W.tinta], [0, 1.09]], W.putih, { seg: 24 })
		.kotak(0.12, 0.02, 0.05, W.putih, { y: 1.1, z: 0.2, r: 0.01, n: 1 }),
	esteh: () => { // teh dalam gelas, sedotan, jeruk
		const j = new Jala().putar([[0, 0], [0.24, 0], [0.27, 0.04], [0.33, 0.78], [0.35, 0.92, W.putih], [0.31, 0.92, W.putih], [0.3, 0.84], [0, 0.84]], W.teh, { seg: 22, kilap: 0.7 });
		j.tabung([[0.05, 0.3, 0], [0.16, 1.2, 0], [0.34, 1.34, 0]], 0.035, W.bata);
		for (const [x, z, r] of [[-0.12, 0.08, 0.3], [0.1, -0.12, 0.9], [-0.05, -0.15, 1.4]]) j.kotak(0.16, 0.14, 0.16, '#ffd9a8', { x, y: 0.87, z, ry: r, rx: 0.3, r: 0.03, n: 1, kilap: 0.8 });
		return j.putar([[0, -0.03], [0.17, -0.03], [0.19, 0, W.mangga], [0.17, 0.03], [0, 0.03]], '#ffe98a', { x: -0.3, y: 0.95, z: 0.05, rz: 1.2, rx: 0.2, seg: 16 });
	},
	donat: () => {
		const j = new Jala().donat(0.34, 0.2, W.kopi, { y: 0.2 }).donat(0.34, 0.215, W.jambu, { y: 0.21, dari: 0.12, sampai: PI - 0.12, kilap: 0.6 });
		const w = [W.mangga, W.putih, W.indigo, W.mint, W.bata];
		for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 0.34 + Math.sin(i * 5.1) * 0.1; j.kotak(0.085, 0.03, 0.03, w[i % 5], { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.215 + Math.sqrt(0.0462 - (r - 0.34) ** 2), ry: i * 1.7, r: 0.012, n: 1 }); }
		return j;
	},
	koin: () => new Jala().putar([[0, -0.05], [0.29, -0.05], [0.31, -0.07], [0.36, -0.07], [0.38, -0.05], [0.38, 0.05], [0.36, 0.07], [0.31, 0.07], [0.29, 0.05], [0, 0.05]], W.mangga, { y: 0.38, rx: PI / 2, seg: 26, kilap: 0.9 })
		.tempel('rp', 0.46, 0.46, { y: 0.38, z: 0.06 }).tempel('rp', 0.46, 0.46, { y: 0.38, z: -0.06, ry: PI }),
	tumpuk: () => { const j = new Jala(); for (let i = 0; i < 6; i++) j.putar([[0, 0], [0.35, 0], [0.38, 0.03], [0.38, 0.1], [0.35, 0.13], [0.3, 0.13], [0.28, 0.115], [0, 0.115]], i % 2 ? W.mangga : W.jingga, { x: Math.sin(i * 2.2) * 0.035, z: Math.cos(i * 1.7) * 0.035, y: i * 0.13, seg: 22, kilap: 0.8 }); return j; },
	kardus: () => new Jala().kotak(1.1, 0.82, 0.9, W.kardus, { y: 0.41, r: 0.03, n: 1, kilap: 0.05 }).kotak(0.2, 0.84, 0.92, W.lakban, { y: 0.41, r: 0.03, n: 1 }).tempel('barkode', 0.36, 0.234, { x: 0.32, y: 0.28, z: 0.456 }),
	stok: () => new Jala().kotak(1.05, 0.66, 0.8, W.kardus, { y: 0.33, r: 0.03, n: 1, kilap: 0.05 }).kotak(0.18, 0.68, 0.82, W.lakban, { y: 0.33, r: 0.03, n: 1 }).kotak(0.72, 0.52, 0.6, W.mangga, { x: -0.08, y: 0.92, ry: 0.3, r: 0.03, n: 1, kilap: 0.05 }).kotak(0.14, 0.54, 0.62, W.putih, { x: -0.08, y: 0.92, ry: 0.3, r: 0.03, n: 1 }).tempel('barkode', 0.34, 0.22, { x: 0.31, y: 0.22, z: 0.406 }),
	kasir: () => {
		const j = new Jala().kotak(1.35, 0.3, 0.95, W.tinta, { y: 0.15, r: 0.06 }).kotak(1.2, 0.17, 0.04, W.abu, { y: 0.15, z: 0.475, r: 0.02, n: 1 }).kotak(0.3, 0.04, 0.04, W.tinta, { y: 0.15, z: 0.5, r: 0.015, n: 1 });
		j.kotak(0.3, 0.3, 0.24, W.abu, { x: -0.14, y: 0.42, z: -0.12, r: 0.05 });
		j.kotak(1.06, 0.78, 0.09, W.putih, { x: -0.14, y: 0.82, z: 0, rx: -0.24, r: 0.05 }).tempel('kasir', 0.98, 0.69, { x: -0.14, y: 0.832, z: 0.047, rx: -0.24 });
		j.kotak(0.4, 0.3, 0.42, W.bata, { x: 0.52, y: 0.43, z: 0.05, r: 0.06 });
		return j.kotak(0.28, 0.62, 0.012, W.putih, { x: 0.52, y: 0.84, z: 0.02, rx: -0.1, r: 0.004, n: 1 }).tempel('struk', 0.27, 0.436, { x: 0.52, y: 0.92, z: 0.024, rx: -0.1 });
	},
	struk: () => new Jala().kotak(0.72, 1.2, 0.025, W.putih, { y: 0.62, r: 0.01, n: 1 }).tempel('struk', 0.7, 1.13, { y: 0.63, z: 0.016 }),
	hp: () => new Jala().kotak(0.92, 1.94, 0.12, W.tinta, { y: 0.97, r: 0.1, kilap: 0.7 }).kotak(0.3, 0.3, 0.05, W.nila, { x: -0.22, y: 1.66, z: -0.06, r: 0.06 }).tempel('layar', 0.83, 1.8, { y: 0.97, z: 0.0625 }),
	laptop: () => {
		const j = new Jala().kotak(2.9, 0.1, 1.9, W.abu, { y: 0.05, r: 0.045, kilap: 0.5 }).kotak(0.84, 0.012, 0.5, '#c5bfdd', { y: 0.1, z: 0.6, r: 0.006, n: 0 });
		for (let b = 0; b < 4; b++) j.kotak(2.5, 0.03, 0.2, W.tinta, { y: 0.105, z: -0.62 + b * 0.25, r: 0.012, n: 1 });
		return j;
	},
	tutup: () => new Jala().kotak(2.9, 1.86, 0.08, W.tinta, { y: 0.93, z: 0.04, r: 0.04, kilap: 0.4 }).tempel('layar', 2.72, 1.7, { y: 0.94, z: 0.0825 }).tempel('B', 0.44, 0.44, { y: 0.93, z: -0.004, ry: PI }),
	kalkulator: () => {
		const j = new Jala().kotak(0.84, 1.16, 0.18, W.langit, { y: 0.58, r: 0.07 }).tempel('kalk', 0.68, 0.21, { y: 0.95, z: 0.092 });
		for (let b = 0; b < 4; b++) for (let k = 0; k < 4; k++) j.kotak(0.14, 0.12, 0.05, k === 3 ? (b === 3 ? W.bata : W.mangga) : W.putih, { x: -0.255 + k * 0.17, y: 0.7 - b * 0.165, z: 0.1, r: 0.02, n: 1 });
		return j;
	},
	grafik: () => {
		const j = new Jala().kotak(1.5, 0.1, 0.62, W.putih, { y: 0.05, r: 0.04, n: 1 });
		[[0.42, W.langit], [0.66, W.mint], [0.94, W.mangga], [1.3, W.bata]].forEach(([h, w], i) => j.kotak(0.25, /** @type {number} */ (h), 0.3, /** @type {string} */ (w), { x: -0.51 + i * 0.34, y: 0.1 + /** @type {number} */ (h) / 2, r: 0.05 }));
		return j;
	},
	naik: () => new Jala().pelat(panah(0, 0.6, 0.55), 0.2, W.mint, { pusat: [0, 0.75], kilap: 0.4 }),
	truk: () => {
		const j = new Jala().kotak(2.3, 0.14, 0.86, W.tinta, { y: 0.33, r: 0.04, n: 1 }).kotak(1.5, 1.05, 0.96, W.putih, { x: -0.38, y: 0.93, r: 0.06 }).kotak(1.5, 0.2, 0.98, W.mangga, { x: -0.38, y: 0.72, r: 0.02, n: 1 });
		j.kotak(0.7, 0.8, 0.88, W.bata, { x: 0.8, y: 0.78, r: 0.12 }).kotak(0.34, 0.34, 0.9, W.langit, { x: 0.86, y: 0.94, r: 0.05, n: 1, kilap: 0.9 }).kotak(0.04, 0.3, 0.68, W.langit, { x: 1.135, y: 0.94, r: 0.015, n: 1, kilap: 0.9 });
		for (const z of [-0.26, 0.26]) j.bola(0.07, W.mangga, { x: 1.15, y: 0.55, z, cincin: 5, seg: 8 });
		for (const x of [-0.72, 0.72]) for (const z of [-0.42, 0.42]) roda(j, x, z);
		return j.tempel('B', 0.5, 0.5, { x: -0.38, y: 1.12, z: 0.497 }).kotak(0.46, 0.46, 0.02, W.indigo, { x: -0.38, y: 1.12, z: 0.48, r: 0.01, n: 1 });
	},
	tas: () => new Jala().kotak(0.86, 0.96, 0.44, W.bata, { y: 0.48, r: 0.04, kuncup: 1.08 }).kotak(0.95, 0.09, 0.5, W.putih, { y: 0.93, r: 0.02, n: 1 }).tabung(busur(0.2, 0, PI, 10, 0, 0.95, 0.2), 0.03, W.tinta).tabung(busur(0.2, 0, PI, 10, 0, 0.95, -0.2), 0.03, W.tinta)
		.putar([[0, -0.01], [0.22, -0.01], [0.22, 0.02], [0, 0.02]], W.mangga, { y: 0.44, z: 0.232, rx: PI / 2, seg: 20 }).tempel('persen', 0.3, 0.3, { y: 0.44, z: 0.262 }),
	megafon: () => new Jala().putar([[0, 0], [0.13, 0, W.tinta], [0.15, 0.04, W.tinta], [0.15, 0.22, W.putih], [0.19, 0.26, W.bata], [0.24, 0.55, W.bata], [0.5, 1.0, W.putih], [0.54, 1.02, W.putih], [0.52, 1.08, W.krem], [0.2, 0.7, W.krem], [0, 0.66]], W.bata, { x: -0.5, y: 0.62, rz: -1.35, seg: 22 })
		.kotak(0.13, 0.44, 0.15, W.tinta, { x: -0.14, y: 0.34, rz: -0.2, r: 0.05 }).bola(0.13, W.mangga, { x: 0.36, y: 0.79, cincin: 7, seg: 12 }),
	chat: () => { const j = new Jala().kotak(1.25, 0.8, 0.32, W.mint, { y: 0.66, r: 0.15 }).pelat([[-0.36, 0.34], [0.02, 0.34], [-0.42, 0.02]], 0.2, W.mint); for (const x of [-0.3, 0, 0.3]) j.bola(0.085, W.putih, { x, y: 0.67, z: 0.17, cincin: 6, seg: 10 }); return j; },
	sasaran: () => {
		const j = new Jala().putar([[0, 0.12, W.mangga], [0.14, 0.12, W.putih], [0.14, 0.1, W.putih], [0.3, 0.1, W.bata], [0.3, 0.08, W.bata], [0.45, 0.08, W.putih], [0.45, 0.06, W.putih], [0.58, 0.06, W.bata], [0.6, 0.02, W.bata], [0.58, -0.06, W.bata], [0, -0.06]], W.bata, { y: 0.66, rx: PI / 2 - 0.12, seg: 26 });
		j.tabung([[0.02, 0.68, 0.12], [0.42, 1.0, 0.72]], 0.03, W.tinta).kotak(0.2, 0.02, 0.2, W.mint, { x: 0.42, y: 1.0, z: 0.72, ry: 0.6, rz: 0.6, r: 0.006, n: 0 }).kotak(0.02, 0.2, 0.2, W.mint, { x: 0.42, y: 1.0, z: 0.72, ry: 0.6, rz: 0.6, r: 0.006, n: 0 });
		for (const s of [-1, 1]) j.tabung([[s * 0.2, 0.5, -0.08], [s * 0.42, 0.03, -0.24]], 0.04, W.tinta);
		return j;
	},
	cabang: () => {
		const j = new Jala().kotak(1.7, 0.08, 0.9, W.mint, { y: 0.04, r: 0.03, n: 1 });
		[[-0.5, 0.6, W.putih, W.bata], [0.1, 0.95, W.krem, W.indigo], [0.6, 0.5, W.putih, W.mangga]].forEach(([x, h, w, a], i) => {
			const X = +x, H = +h, l = i === 1 ? 0.6 : 0.46;
			j.kotak(l, H, 0.5, String(w), { x: X, y: 0.08 + H / 2, z: -0.06, r: 0.03, n: 1 }).kotak(l + 0.1, 0.12, 0.64, String(a), { x: X, y: 0.08 + H, z: -0.03, r: 0.04, n: 1 }).kotak(l * 0.34, 0.26, 0.03, W.tinta, { x: X, y: 0.21, z: 0.195, r: 0.01, n: 1 });
			if (i === 1) for (const k of [-1, 1]) j.kotak(0.15, 0.17, 0.03, W.langit, { x: X + k * 0.14, y: 0.68, z: 0.195, r: 0.01, n: 1, kilap: 0.9 });
		});
		return j;
	},
	jam: () => {
		const j = new Jala().putar([[0, -0.14], [0.44, -0.14], [0.5, -0.08], [0.5, 0.1], [0.45, 0.13], [0.42, 0.1, W.putih], [0, 0.1, W.putih]], W.bata, { y: 0.6, rx: PI / 2, seg: 26 });
		j.kotak(0.05, 0.28, 0.03, W.tinta, { y: 0.72, z: 0.12, r: 0.012, n: 1 }).kotak(0.05, 0.22, 0.03, W.tinta, { x: 0.08, y: 0.55, z: 0.12, rz: 1, r: 0.012, n: 1 }).bola(0.045, W.bata, { y: 0.6, z: 0.13, cincin: 5, seg: 8 });
		for (const s of [-1, 1]) j.putar([[0, 0.14], [0.1, 0.12], [0.17, 0.04], [0.18, 0], [0, 0]], W.mangga, { x: s * 0.33, y: 1.02, rz: -s * 0.65, seg: 14 }).tabung([[s * 0.28, 0.24, 0], [s * 0.42, 0.02, 0]], 0.045, W.tinta);
		return j.tabung(busur(0.12, 0, PI, 8, 0, 1.12), 0.028, W.tinta);
	},
	gaji: () => new Jala().kotak(0.86, 0.44, 0.03, W.mint, { x: 0.05, y: 0.78, z: -0.03, rz: 0.08, r: 0.01, n: 1 }).kotak(0.86, 0.44, 0.03, '#7be3c3', { x: -0.05, y: 0.7, z: 0.02, rz: -0.06, r: 0.01, n: 1 }).kotak(1.16, 0.74, 0.12, W.jambu, { y: 0.37, z: 0.02, r: 0.04 })
		.pelat([[-0.55, 0.72], [0.55, 0.72], [0, 0.3]], 0.04, '#ff7fb0', { z: 0.095 }).putar([[0, 0], [0.13, 0], [0.13, 0.04], [0, 0.04]], W.mangga, { y: 0.38, z: 0.1, rx: PI / 2, seg: 16 }),
	buku: () => new Jala().kotak(0.98, 1.24, 0.26, W.indigo, { y: 0.62, r: 0.04 }).kotak(0.93, 1.16, 0.18, W.putih, { x: 0.05, y: 0.62, r: 0.01, n: 1 }).kotak(0.12, 1.25, 0.28, W.nila, { x: -0.44, y: 0.625, r: 0.04, n: 1 }).tempel('buku', 0.76, 0.95, { x: 0.05, y: 0.62, z: 0.133 }).kotak(0.1, 0.4, 0.02, W.bata, { x: 0.3, y: 1.12, z: -0.02, r: 0.005, n: 0 }),
	kartu: () => new Jala().kotak(1.2, 0.78, 0.06, W.putih, { y: 0.6, r: 0.03 }).kotak(1.2, 0.14, 0.064, W.indigo, { y: 0.92, r: 0.03, n: 1 }).tempel('kartu', 1.04, 0.62, { y: 0.52, z: 0.034 }).tabung([[-0.12, 0.98, 0], [-0.3, 1.35, 0], [0.3, 1.35, 0], [0.12, 0.98, 0]], 0.03, W.bata),
	gembok: () => new Jala().tabung([[-0.27, 0.7, 0], ...busur(0.27, PI, 0, 10, 0, 1.0), [0.27, 0.7, 0]], 0.075, W.abu, { kilap: 0.9 }).kotak(0.92, 0.78, 0.4, W.mangga, { y: 0.39, r: 0.12, kilap: 0.6 }).putar([[0, 0], [0.1, 0], [0.1, 0.02], [0, 0.02]], W.tinta, { y: 0.45, z: 0.2, rx: PI / 2, seg: 14 }).kotak(0.08, 0.22, 0.03, W.tinta, { y: 0.32, z: 0.205, r: 0.01, n: 1 }),
	perisai: () => {
		const t = [[0, 1.3], [0.3, 1.2], [0.56, 1.14], [0.55, 0.7], [0.44, 0.38], [0.22, 0.14], [0, 0], [-0.22, 0.14], [-0.44, 0.38], [-0.55, 0.7], [-0.56, 1.14], [-0.3, 1.2]];
		return new Jala().pelat(t, 0.2, W.indigo, { pusat: [0, 0.7] }).pelat(t.map(([x, y]) => [x * 0.78, 0.7 + (y - 0.7) * 0.78]), 0.27, W.langit, { pusat: [0, 0.7] }).tabung([[-0.2, 0.7, 0.15], [-0.05, 0.54, 0.15], [0.24, 0.88, 0.15]], 0.06, W.putih);
	},
	kunci: () => new Jala().kotak(0.92, 1.16, 0.2, W.putih, { y: 0.58, r: 0.08 }).kotak(0.72, 0.2, 0.03, W.tinta, { y: 0.96, z: 0.1, r: 0.01, n: 1 }).bola(0.045, W.mangga, { x: -0.21, y: 0.96, z: 0.12, cincin: 5, seg: 8 }).bola(0.045, W.mangga, { x: -0.07, y: 0.96, z: 0.12, cincin: 5, seg: 8 }).bola(0.045, W.mangga, { x: 0.07, y: 0.96, z: 0.12, cincin: 5, seg: 8 }).bola(0.045, W.mangga, { x: 0.21, y: 0.96, z: 0.12, cincin: 5, seg: 8 })
		.kotak(0.18, 0.15, 0.07, W.indigo, { x: -0.24, y: 0.68, z: 0.11, r: 0.03, n: 1 }).kotak(0.18, 0.15, 0.07, W.indigo, { y: 0.68, z: 0.11, r: 0.03, n: 1 }).kotak(0.18, 0.15, 0.07, W.indigo, { x: 0.24, y: 0.68, z: 0.11, r: 0.03, n: 1 }).kotak(0.18, 0.15, 0.07, W.indigo, { x: -0.24, y: 0.47, z: 0.11, r: 0.03, n: 1 }).kotak(0.18, 0.15, 0.07, W.indigo, { y: 0.47, z: 0.11, r: 0.03, n: 1 }).kotak(0.18, 0.15, 0.07, W.indigo, { x: 0.24, y: 0.47, z: 0.11, r: 0.03, n: 1 }).kotak(0.18, 0.15, 0.07, W.bata, { x: -0.24, y: 0.26, z: 0.11, r: 0.03, n: 1 }).kotak(0.18, 0.15, 0.07, W.indigo, { y: 0.26, z: 0.11, r: 0.03, n: 1 }).kotak(0.18, 0.15, 0.07, W.mint, { x: 0.24, y: 0.26, z: 0.11, r: 0.03, n: 1 }),
	jurnal: () => new Jala().kotak(1.5, 0.08, 1.1, W.bata, { y: 0.55, rx: 1.12, r: 0.03, n: 1 }).kotak(1.38, 0.1, 1.0, W.putih, { y: 0.565, z: 0.03, rx: 1.12, r: 0.03, n: 1 }).kotak(0.03, 0.11, 1.0, W.abu, { y: 0.567, z: 0.034, rx: 1.12, r: 0.01, n: 0 }).tempel('halaman', 0.64, 0.62, { x: -0.34, y: 0.59, z: 0.083, rx: 1.12 - PI / 2 }).tempel('halaman', 0.64, 0.62, { x: 0.35, y: 0.59, z: 0.083, rx: 1.12 - PI / 2 }),
	robot: () => {
		const j = new Jala().kotak(1.0, 0.92, 0.72, W.putih, { y: 0.68, r: 0.24 }).kotak(0.5, 0.36, 0.05, W.indigo, { y: 0.72, z: 0.36, r: 0.02, n: 1 }).tempel('B', 0.34, 0.34, { y: 0.72, z: 0.387 });
		for (const s of [-1, 1]) j.kotak(0.32, 0.24, 0.5, W.tinta, { x: s * 0.25, y: 0.12, z: 0.05, r: 0.09 });
		return j;
	},
	lengan: () => new Jala().tabung([[0, 0, 0], [0.16, -0.16, 0.04], [0.2, -0.38, 0.12]], 0.085, W.mangga).bola(0.14, W.putih, { x: 0.2, y: -0.44, z: 0.14, cincin: 7, seg: 12 }),
	kepala: () => new Jala().putar([[0, -0.1], [0.16, -0.1], [0.16, 0.06], [0, 0.06]], W.tinta, { seg: 14 }).kotak(1.36, 0.98, 0.92, W.putih, { y: 0.52, r: 0.28 }).kotak(1.1, 0.64, 0.1, W.tinta, { y: 0.52, z: 0.43, r: 0.049, kilap: 0.9 })
		.tabung([[0, 1.0, 0], [0, 1.24, 0]], 0.035, W.tinta).bola(0.11, W.bata, { y: 1.32, cincin: 7, seg: 12 }).kotak(0.12, 0.36, 0.36, W.mangga, { x: 0.7, y: 0.52, r: 0.05 }).kotak(0.12, 0.36, 0.36, W.mangga, { x: -0.7, y: 0.52, r: 0.05 }).tabung(busur(0.13, PI * 1.15, PI * 1.85, 6, 0, 0.48, 0.49), 0.025, W.putih),
	mata: () => new Jala().kotak(0.13, 0.22, 0.05, '#8dfbe0', { r: 0.024, n: 1, kilap: 0 }),
	gerobak: () => {
		const j = new Jala().kotak(1.6, 0.66, 0.8, W.mangga, { y: 0.76, r: 0.06 }).kotak(1.7, 0.08, 0.9, W.putih, { y: 1.12, r: 0.03, n: 1 });
		for (const s of [-1, 1]) j.kotak(0.07, 0.85, 0.07, W.putih, { x: s * 0.72, y: 1.5, r: 0.02, n: 1 });
		for (let i = 0; i < 5; i++) j.kotak(0.38, 0.09, 1.02, i % 2 ? W.putih : W.bata, { x: -0.76 + i * 0.38, y: 1.95, r: 0.03, n: 1 });
		for (const z of [-0.46, 0.46]) roda(j, -0.4, z, 0.34);
		return j.kotak(0.1, 0.44, 0.5, W.tinta, { x: 0.62, y: 0.22, r: 0.03, n: 1 }).tabung([[0.8, 0.86, 0.25], [1.15, 0.94, 0.25], [1.15, 0.94, -0.25], [0.8, 0.86, -0.25]], 0.035, W.tinta).kotak(0.9, 0.3, 0.02, W.tinta, { x: 0, y: 0.8, z: 0.405, r: 0.01, n: 1 }).tempel('papan', 0.84, 0.2, { y: 0.8, z: 0.418 });
	},
	toko: () => kios(new Jala()),
	gedung: () => {
		const j = new Jala().kotak(2.3, 0.1, 1.5, W.abu, { y: 0.05, r: 0.04, n: 1 });
		[[0.62, 1.95, 1.2, W.indigo], [1.42, 1.72, 1.06, W.putih], [2.16, 1.45, 0.92, W.langit]].forEach(([y, w, d, k], i) => {
			j.kotak(+w, i ? 0.72 : 1.0, +d, String(k), { y: +y + (i ? 0.04 : 0), r: 0.05, n: 1 });
			for (let q = 0; q < (i ? 4 : 0); q++) j.kotak(0.22, 0.32, 0.03, W.tinta, { x: -0.48 + q * 0.32, y: +y + 0.04, z: +d / 2 + 0.002, r: 0.012, n: 1, kilap: 0.9 });
		});
		for (let i = 0; i < 6; i++) j.kotak(0.34, 0.06, 0.4, i % 2 ? W.putih : W.bata, { x: -0.85 + i * 0.34, y: 0.92, z: 0.72, rx: 0.4, r: 0.02, n: 1 });
		j.kotak(0.5, 0.62, 0.04, W.tinta, { y: 0.42, z: 0.6, r: 0.01, n: 1 });
		for (const s of [-1, 1]) j.kotak(0.44, 0.42, 0.04, W.langit, { x: s * 0.62, y: 0.46, z: 0.6, r: 0.01, n: 1, kilap: 0.9 });
		return j.kotak(1.1, 0.4, 0.1, W.bata, { y: 2.8, z: 0.2, r: 0.06 }).tempel('cabang', 0.8, 0.33, { y: 2.8, z: 0.255 });
	},
	pot: () => {
		const j = new Jala().putar([[0, 0], [0.2, 0], [0.28, 0.36], [0.32, 0.37], [0.32, 0.46], [0.27, 0.46], [0.25, 0.4, W.coklat], [0, 0.4]], W.bata, { seg: 16, kilap: 0.1 });
		for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 0.17 : 0; j.bola(0.15, i % 2 ? W.daun : W.mint, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.72 + (i % 3) * 0.13, s: [0.8, 1.6, 0.5], ry: a, rz: Math.cos(a) * 0.5, cincin: 6, seg: 8 }); }
		return j;
	},
	logo: () => new Jala().kotak(1.5, 1.5, 0.5, W.mangga, { y: 0.75, r: 0.2, kilap: 0.5 }).kotak(1.16, 1.16, 0.04, W.nila, { y: 0.75, z: 0.25, r: 0.015, n: 1 }).tempel('B', 1.0, 1.0, { y: 0.75, z: 0.273 }),
	papanrak: () => new Jala().kotak(1, 0.11, 1, '#fff6e2', { y: -0.055, z: 0, r: 0.03, n: 1 })
};
