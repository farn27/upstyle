// @ts-nocheck — kode numerik/WebGL, tipe tidak dirinci
/**
 * barang.js — semua benda 3D landing page, dirakit dari bentuk dasar. Alas di y = 0, muka menghadap +z.
 * Satu keluarga bahan saja: porselen putih, dua turunannya, tinta, sedikit iris, dan logam sampanye khusus uang.
 */
import { Jala } from './jala.js';

export const W = { putih: '#f5f3f7', p2: '#e4e0ea', p3: '#cbc5d6', iris: '#a59dc6', tinta: '#322c42', logam: '#dcc7a3' };
W.bata = W.iris; W.mangga = W.p2; W.krem = '#ece9f0'; W.abu = '#dcd8e3'; W.langit = W.p3; W.mint = W.p2; W.indigo = W.iris; W.nila = W.tinta; W.kardus = W.p2; W.lakban = W.putih;
const PI = Math.PI;
const busur = (r, a0, a1, n, x = 0, y = 0, z = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; });
/** Lengkung seperempat lingkaran untuk tepi profil putar */
const tepi = (r, y, b, a0, a1, warna, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; const t = [r + Math.cos(a) * b, y + Math.sin(a) * b]; if (warna) t.push(warna); return t; });
/** Kurva halus (Catmull-Rom) lewat beberapa titik, untuk gagang dan garis lentur */
const luwes = (P, n = 8) => { const J = [P[0], ...P, P[P.length - 1]], h = []; for (let k = 0; k < P.length - 1; k++) for (let i = 0; i < n; i++) { const f = i / n; h.push([0, 1, 2].map((a) => { const [p, q, r, s] = [J[k][a], J[k + 1][a], J[k + 2][a], J[k + 3][a]]; return 0.5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f * f + (3 * q - p - 3 * r + s) * f * f * f); })); } h.push(P[P.length - 1]); return h; };

/** Kios beratap belang. */
function kios(j, papan = 'papan') {
	j.kotak(2.5, 0.12, 1.5, W.abu, { y: 0.06, r: 0.04, n: 1 });
	j.kotak(2.3, 0.82, 0.62, W.putih, { y: 0.53, z: 0.42, r: 0.05, n: 1 });
	for (let i = 0; i < 5; i++) j.kotak(0.3, 0.56, 0.04, W.p2, { x: -0.84 + i * 0.42, y: 0.5, z: 0.74, r: 0.02, n: 1 });
	j.kotak(2.46, 0.1, 0.78, W.krem, { y: 0.98, z: 0.44, r: 0.04, n: 1 });
	j.kotak(2.3, 1.9, 0.1, W.krem, { y: 1.05, z: -0.6, r: 0.03, n: 1 });
	for (const s of [-1, 1]) { j.kotak(0.1, 1.95, 0.1, W.putih, { x: s * 1.12, y: 1.05, z: 0.66, r: 0.03, n: 1 }); j.kotak(0.08, 1.9, 1.2, W.krem, { x: s * 1.13, y: 1.05, z: 0, r: 0.03, n: 1 }); }
	j.kotak(2.1, 0.06, 0.3, W.putih, { y: 1.5, z: -0.42, r: 0.02, n: 1 });
	const n = 7, l = 2.8 / n;
	for (let i = 0; i < n; i++) {
		const w = i % 2 ? W.putih : W.iris, x = -1.4 + l * (i + 0.5);
		j.kotak(l, 0.07, 1.62, w, { x, y: 2.24, z: 0.16, rx: 0.34, r: 0.02, n: 1 });
		j.putar([[0, -0.03], [l / 2, -0.03], [l / 2, 0.03], [0, 0.03]], w, { x, y: 1.95, z: 0.945, rx: PI / 2, seg: 24 });
	}
	j.kotak(1.7, 0.42, 0.1, W.tinta, { y: 2.66, z: 0.1, r: 0.08 });
	j.tempel(papan, 1.5, 0.36, { y: 2.66, z: 0.157 });
	return j;
}
const roda = (j, x, z, r = 0.26) => { j.putar([[0, -0.09], [r - 0.04, -0.09], [r, -0.05], [r, 0.05], [r - 0.04, 0.09], [r * 0.55, 0.09, W.abu], [r * 0.5, 0.12, W.abu], [0, 0.12]], W.tinta, { x, y: r, z, rx: z > 0 ? PI / 2 : -PI / 2, seg: 32 }); };

/** @type {Record<string, () => Jala>} */
export const MODEL = {
	kopi: () => new Jala()
		.putar([[0, 0], [0.24, 0], ...tepi(0.24, 0.03, 0.03, -PI / 2, -0.1), [0.31, 0.3], ...tepi(0.315, 0.32, 0.012, -PI / 2, 0, W.iris, 3), [0.362, 0.66, W.iris], [0.35, 0.68], [0.395, 0.94], ...tepi(0.41, 0.965, 0.025, -PI / 2, PI / 2, W.p2), [0.385, 0.995, W.p2], [0.365, 1.05, W.p2], ...tepi(0.33, 1.05, 0.03, 0, PI / 2, W.p2), [0.3, 1.075, W.p2], [0.285, 1.05, W.p2], [0, 1.05, W.p2]], W.putih, { seg: 56 }),
	donat: () => new Jala().donat(0.33, 0.19, W.p3, { y: 0.19, seg: 60 }).donat(0.33, 0.203, W.putih, { y: 0.2, dari: 0.2, sampai: PI - 0.2, kilap: 0.7, seg: 60 }),
	koin: () => new Jala().putar([[0, -0.03], [0.3, -0.03], [0.315, -0.045], ...tepi(0.355, -0.025, 0.025, -PI / 2, 0), ...tepi(0.355, 0.025, 0.025, 0, PI / 2), [0.315, 0.045], [0.3, 0.03], [0, 0.03]], W.logam, { y: 0.38, rx: PI / 2, seg: 64, kilap: 1 })
		.tempel('rp', 0.44, 0.44, { y: 0.38, z: 0.034 }).tempel('rp', 0.44, 0.44, { y: 0.38, z: -0.034, ry: PI }),
	tumpuk: () => { const j = new Jala(); for (let i = 0; i < 7; i++) j.putar([[0, 0], [0.34, 0], ...tepi(0.34, 0.025, 0.025, -PI / 2, 0, null, 3), ...tepi(0.34, 0.065, 0.025, 0, PI / 2, null, 3), [0.3, 0.09], [0.285, 0.08], [0, 0.08]], W.logam, { x: Math.sin(i * 2.2) * 0.03, z: Math.cos(i * 1.7) * 0.03, y: i * 0.092, seg: 48, kilap: 1 }); return j; },
	stok: () => new Jala().kotak(1.05, 0.66, 0.8, W.p2, { y: 0.33, r: 0.035, kilap: 0.1 }).kotak(0.17, 0.668, 0.808, W.putih, { y: 0.33, r: 0.036 }).kotak(0.72, 0.5, 0.6, W.putih, { x: -0.08, y: 0.91, ry: 0.3, r: 0.035, kilap: 0.1 }).kotak(0.13, 0.508, 0.608, W.iris, { x: -0.08, y: 0.91, ry: 0.3, r: 0.036 }).tempel('barkode', 0.3, 0.195, { x: 0.31, y: 0.2, z: 0.406 }),
	kasir: () => {
		const j = new Jala().lempeng(1.35, 0.95, 0.24, 0.12, 0.05, W.p2, { y: 0.12, rx: -PI / 2 }).lempeng(1.1, 0.1, 0.02, 0.04, 0.01, W.putih, { y: 0.12, z: 0.478 }).lempeng(0.26, 0.025, 0.02, 0.012, 0.008, W.p3, { y: 0.12, z: 0.492, q: 4 });
		j.tabung([[-0.14, 0.2, -0.14], [-0.14, 0.62, -0.1]], 0.085, W.p3);
		j.lempeng(1.1, 0.78, 0.06, 0.07, 0.025, W.putih, { x: -0.14, y: 0.8, rx: -0.24 }).tempel('kasir', 0.99, 0.693, { x: -0.14, y: 0.808, z: 0.032, rx: -0.24, bulat: 0.03 });
		j.lempeng(0.38, 0.42, 0.26, 0.09, 0.05, W.iris, { x: 0.52, y: 0.37, z: 0.05, rx: -PI / 2 });
		return j.lempeng(0.27, 0.62, 0.006, 0.01, 0.003, W.putih, { x: 0.52, y: 0.78, z: 0.03, rx: -0.14 }).tempel('struk', 0.26, 0.42, { x: 0.52, y: 0.86, z: 0.024, rx: -0.14 });
	},
	hp: () => new Jala().lempeng(0.92, 1.92, 0.09, 0.13, 0.035, W.tinta, { y: 0.96, kilap: 0.6, q: 10 }).lempeng(0.27, 0.27, 0.03, 0.08, 0.012, W.tinta, { x: -0.24, y: 1.7, z: -0.055, kilap: 0.7 }).tempel('layar', 0.855, 1.855, { y: 0.96, z: 0.0465, bulat: 0.1 }),
	laptop: () => {
		const j = new Jala().lempeng(2.9, 1.95, 0.085, 0.13, 0.03, W.abu, { y: 0.045, rx: -PI / 2, kilap: 0.6, q: 9 }).lempeng(0.9, 0.52, 0.006, 0.05, 0.003, W.p3, { y: 0.089, z: 0.62, rx: -PI / 2 });
		for (let b = 0; b < 4; b++) for (let k = 0; k < 11; k++) j.lempeng(0.2, 0.17, 0.02, 0.035, 0.008, W.tinta, { x: -1.15 + k * 0.23, y: 0.094, z: -0.62 + b * 0.205, rx: -PI / 2, q: 2, k: 1, kilap: 0.15 });
		return j.lempeng(1.12, 0.15, 0.02, 0.035, 0.008, W.tinta, { y: 0.094, z: 0.2, rx: -PI / 2, q: 2, k: 1, kilap: 0.15 });
	},
	tutup: () => new Jala().lempeng(2.9, 1.86, 0.055, 0.13, 0.02, W.abu, { y: 0.93, z: 0.028, kilap: 0.6, q: 9 }).lempeng(2.84, 1.8, 0.006, 0.1, 0.003, W.tinta, { y: 0.93, z: 0.056, kilap: 0.2, q: 9 }).tempel('layar', 2.72, 1.7, { y: 0.93, z: 0.0605, bulat: 0.05 }).tempel('B', 0.34, 0.34, { y: 0.93, z: -0.002, ry: PI }),
	kalkulator: () => {
		const j = new Jala().lempeng(0.84, 1.18, 0.13, 0.13, 0.045, W.putih, { y: 0.59 }).lempeng(0.68, 0.23, 0.01, 0.05, 0.005, W.tinta, { y: 0.96, z: 0.065 }).tempel('kalk', 0.62, 0.19, { y: 0.96, z: 0.0715 });
		for (let b = 0; b < 4; b++) for (let k = 0; k < 4; k++) j.lempeng(0.135, 0.125, 0.045, 0.045, 0.018, k === 3 ? (b === 3 ? W.tinta : W.iris) : W.p2, { x: -0.2625 + k * 0.175, y: 0.7 - b * 0.165, z: 0.075, q: 4, k: 2 });
		return j;
	},
	grafik: () => {
		const j = new Jala().lempeng(1.5, 0.62, 0.06, 0.12, 0.025, W.putih, { y: 0.03, rx: -PI / 2 });
		[[0.4, W.putih], [0.64, W.p2], [0.92, W.p3], [1.28, W.iris]].forEach(([h, w], i) => j.putar([[0, 0], [0.12, 0], [0.12, +h - 0.05], ...tepi(0.07, +h - 0.05, 0.05, 0, PI / 2), [0, +h]], String(w), { x: -0.51 + i * 0.34, y: 0.06, seg: 36 }));
		return j;
	},
	truk: () => {
		const j = new Jala().kotak(2.3, 0.1, 0.8, W.p3, { y: 0.33, r: 0.04 }).kotak(1.5, 1.05, 0.96, W.putih, { x: -0.38, y: 0.93, r: 0.07 });
		j.kotak(0.7, 0.8, 0.9, W.p2, { x: 0.8, y: 0.78, r: 0.17 }).kotak(0.32, 0.32, 0.905, W.tinta, { x: 0.86, y: 0.94, r: 0.06, kilap: 0.8 }).kotak(0.03, 0.3, 0.64, W.tinta, { x: 1.14, y: 0.94, r: 0.014, kilap: 0.8 });
		for (const x of [-0.72, 0.72]) for (const z of [-0.42, 0.42]) roda(j, x, z);
		return j.lempeng(0.44, 0.44, 0.02, 0.11, 0.008, W.iris, { x: -0.38, y: 0.98, z: 0.486 }).tempel('B', 0.38, 0.38, { x: -0.38, y: 0.98, z: 0.499 });
	},
	tas: () => new Jala().kotak(0.84, 0.98, 0.4, W.putih, { y: 0.49, r: 0.03, kuncup: 1.06 }).tabung(luwes([[-0.2, 0.9, 0.215], [-0.18, 1.14, 0.2], [0, 1.28, 0.17], [0.18, 1.14, 0.2], [0.2, 0.9, 0.215]]), 0.018, W.iris).tabung(luwes([[-0.2, 0.96, -0.2], [-0.18, 1.12, -0.18], [0, 1.24, -0.15], [0.18, 1.12, -0.18], [0.2, 0.96, -0.2]]), 0.018, W.iris).tempel('Bt', 0.34, 0.34, { y: 0.46, z: 0.208 }),
	megafon: () => new Jala().putar([[0, 0], ...tepi(0.1, 0.04, 0.04, -PI / 2, 0, W.iris), [0.14, 0.22, W.iris], [0.16, 0.24], [0.18, 0.4], [0.23, 0.6], [0.32, 0.8], [0.46, 0.98], ...tepi(0.5, 1.02, 0.025, -0.6, PI, W.p2), [0.36, 0.84, W.p2], [0.24, 0.68, W.p2], [0.14, 0.62, W.p2], [0, 0.6, W.p2]], W.putih, { x: -0.5, y: 0.62, rz: -1.35, seg: 52 })
		.tabung(luwes([[-0.1, 0.6, 0], [-0.13, 0.4, 0], [-0.06, 0.16, 0]]), 0.065, W.p3).bola(0.065, W.p3, { x: -0.06, y: 0.16 }).bola(0.1, W.iris, { x: 0.3, y: 0.775 }),
	chat: () => { const j = new Jala().lempeng(1.25, 0.82, 0.24, 0.32, 0.09, W.putih, { y: 0.66, q: 12, k: 5 }).pelat([[-0.34, 0.36], [0.0, 0.3], [-0.4, 0.06]], 0.12, W.putih); for (const x of [-0.27, 0, 0.27]) j.bola(0.07, W.iris, { x, y: 0.67, z: 0.12 }); return j; },
	sasaran: () => {
		const ring = (r, z, w) => [[r, z, w], ...tepi(r, z - 0.012, 0.012, PI / 2, 0, w, 2).slice(1)].reverse();
		const j = new Jala().putar([[0, -0.06], ...tepi(0.56, -0.02, 0.04, -PI / 2, 0, W.putih), ...ring(0.59, 0.05, W.putih), [0.46, 0.05, W.p3], [0.46, 0.065, W.p3], [0.31, 0.065, W.putih], [0.31, 0.08, W.putih], [0.15, 0.08, W.iris], [0.15, 0.095, W.iris], [0, 0.095, W.iris]].map((t, i) => (i ? t : [0, -0.06])), W.putih, { y: 0.66, rx: PI / 2 - 0.12, seg: 60 });
		j.tabung([[0.02, 0.68, 0.1], [0.4, 0.98, 0.7]], 0.02, W.tinta).bola(0.05, W.logam, { x: 0.41, y: 0.988, z: 0.716, kilap: 1 });
		for (const q of [-1, 1]) j.tabung(luwes([[q * 0.2, 0.5, -0.08], [q * 0.34, 0.2, -0.16], [q * 0.42, 0.03, -0.24]]), 0.03, W.p3);
		return j;
	},
	cabang: () => {
		const j = new Jala().lempeng(1.7, 0.9, 0.06, 0.14, 0.025, W.p2, { y: 0.03, rx: -PI / 2 });
		[[-0.5, 0.6, W.putih, W.p3], [0.1, 0.98, W.putih, W.iris], [0.62, 0.48, W.putih, W.p3]].forEach(([x, h, w, a], i) => {
			const X = +x, H = +h, l = i === 1 ? 0.56 : 0.44;
			j.kotak(l, H, 0.5, String(w), { x: X, y: 0.06 + H / 2, z: -0.06, r: 0.03 }).kotak(l + 0.08, 0.07, 0.6, String(a), { x: X, y: 0.06 + H, z: -0.04, r: 0.03 }).lempeng(l * 0.34, 0.26, 0.02, 0.03, 0.006, W.tinta, { x: X, y: 0.2, z: 0.19, q: 3 });
			if (i === 1) for (const k of [-1, 1]) j.lempeng(0.12, 0.18, 0.02, 0.03, 0.006, W.p3, { x: X + k * 0.12, y: 0.7, z: 0.19, q: 3 });
		});
		return j;
	},
	jam: () => {
		const j = new Jala().putar([[0, -0.1], ...tepi(0.46, -0.05, 0.05, -PI / 2, 0), ...tepi(0.46, 0.06, 0.05, 0, PI / 2), [0.43, 0.1], [0.42, 0.075], [0, 0.075]], W.putih, { y: 0.56, rx: PI / 2, seg: 64 });
		for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; j.lempeng(0.012, i % 3 ? 0.035 : 0.07, 0.01, 0.005, 0.003, i % 3 ? W.p3 : W.tinta, { x: Math.sin(a) * 0.36, y: 0.56 + Math.cos(a) * 0.36, z: 0.08, rz: -a, q: 1, k: 1 }); }
		j.lempeng(0.028, 0.24, 0.012, 0.014, 0.004, W.tinta, { x: -0.052, y: 0.66, z: 0.09, rz: 0.5, q: 3 }).lempeng(0.02, 0.31, 0.012, 0.01, 0.004, W.tinta, { x: 0.12, y: 0.63, z: 0.1, rz: -1.05, q: 3 }).putar([[0, 0], [0.03, 0], [0.03, 0.02], [0, 0.02]], W.logam, { y: 0.56, z: 0.09, rx: PI / 2, kilap: 1, seg: 20 });
		for (const q of [-1, 1]) j.tabung([[q * 0.24, 0.16, 0], [q * 0.32, 0.03, 0.03]], 0.03, W.iris).bola(0.03, W.iris, { x: q * 0.32, y: 0.03, z: 0.03 });
		return j;
	},
	gaji: () => new Jala().lempeng(0.9, 0.5, 0.012, 0.03, 0.004, W.p3, { x: 0.05, y: 0.76, z: -0.03, rz: 0.08 }).lempeng(0.9, 0.5, 0.012, 0.03, 0.004, W.p2, { x: -0.04, y: 0.7, z: -0.005, rz: -0.05 }).lempeng(1.16, 0.76, 0.07, 0.07, 0.03, W.putih, { y: 0.38, z: 0.045 })
		.pelat([[-0.52, 0.735], [0.52, 0.735], [0.06, 0.36], [0, 0.335], [-0.06, 0.36]], 0.02, W.p2, { z: 0.087 }).putar([[0, 0], [0.1, 0], ...tepi(0.1, 0.015, 0.015, -PI / 2, PI / 2, null, 4), [0, 0.03]], W.logam, { y: 0.38, z: 0.095, rx: PI / 2, seg: 36, kilap: 1 }),
	buku: () => new Jala().lempeng(1.0, 1.28, 0.03, 0.05, 0.012, W.iris, { y: 0.64, z: 0.105 }).lempeng(1.0, 1.28, 0.03, 0.05, 0.012, W.iris, { y: 0.64, z: -0.105 }).kotak(0.93, 1.19, 0.18, W.putih, { x: 0.01, y: 0.64, r: 0.012, n: 1, kilap: 0 }).putar([[0, -0.64], [0.1, -0.64], ...tepi(0.105, -0.625, 0.015, -PI / 2, 0, null, 3), ...tepi(0.105, 0.625, 0.015, 0, PI / 2, null, 3), [0, 0.64]], W.iris, { x: -0.47, y: 0.64, seg: 28 }).tempel('buku', 0.7, 0.875, { x: 0.03, y: 0.66, z: 0.122 }).tabung(luwes([[0.26, 1.15, 0.0], [0.27, 1.27, 0.03], [0.31, 1.37, 0.09]]), 0.012, W.logam, { kilap: 1 }),
	kartu: () => new Jala().lempeng(1.2, 0.76, 0.03, 0.09, 0.012, W.putih, { y: 0.46 }).tempel('kartu', 1.04, 0.65, { y: 0.46, z: 0.0165 }),
	gembok: () => new Jala().tabung(luwes([[-0.25, 0.6, 0], [-0.25, 0.92, 0], [-0.18, 1.12, 0], [0, 1.21, 0], [0.18, 1.12, 0], [0.25, 0.92, 0], [0.25, 0.6, 0]]), 0.062, W.logam, { kilap: 1, seg: 20 }).lempeng(0.92, 0.78, 0.34, 0.2, 0.09, W.putih, { y: 0.39, q: 12, k: 5 }).putar([[0, 0], [0.075, 0], [0.075, 0.01], [0, 0.01]], W.tinta, { y: 0.44, z: 0.168, rx: PI / 2, seg: 28 }).lempeng(0.05, 0.2, 0.012, 0.024, 0.003, W.tinta, { y: 0.34, z: 0.172, q: 4 }),
	perisai: () => {
		const t = luwes([[0, 1.32, 0], [0.26, 1.21, 0], [0.55, 1.14, 0], [0.56, 0.78, 0], [0.42, 0.36, 0], [0, 0, 0], [-0.42, 0.36, 0], [-0.56, 0.78, 0], [-0.55, 1.14, 0], [-0.26, 1.21, 0], [0, 1.32, 0]], 6).slice(0, -1).map(([x, y]) => [x, y]);
		return new Jala().pelat(t, 0.12, W.putih, { pusat: [0, 0.7] }).tabung([...t, t[0], t[1]].map(([x, y]) => [x, y, 0]), 0.06, W.putih).pelat(t.map(([x, y]) => [x * 0.76, 0.7 + (y - 0.7) * 0.76]), 0.15, W.p2, { pusat: [0, 0.7] }).tabung(luwes([[-0.2, 0.7, 0.09], [-0.05, 0.55, 0.09], [0.24, 0.88, 0.09]], 1), 0.032, W.logam, { kilap: 1 });
	},
	kunci: () => {
		const j = new Jala().lempeng(0.92, 1.18, 0.14, 0.16, 0.05, W.putih, { y: 0.59 }).lempeng(0.72, 0.2, 0.01, 0.06, 0.005, W.tinta, { y: 0.97, z: 0.07 });
		for (let i = 0; i < 4; i++) j.bola(0.028, W.logam, { x: -0.18 + i * 0.12, y: 0.97, z: 0.08, kilap: 1, seg: 14, cincin: 8 });
		for (let b = 0; b < 3; b++) for (let k = 0; k < 3; k++) j.lempeng(0.17, 0.15, 0.04, 0.06, 0.016, b === 2 && k === 2 ? W.iris : W.p2, { x: -0.24 + k * 0.24, y: 0.7 - b * 0.21, z: 0.08, q: 5, k: 2 });
		return j;
	},
	jurnal: () => new Jala().lempeng(1.52, 1.1, 0.03, 0.06, 0.012, W.iris, { y: 0.52, rx: -0.45 }).lempeng(0.7, 1.0, 0.05, 0.03, 0.02, W.putih, { x: -0.355, y: 0.535, z: 0.03, rx: -0.45, ry: 0.0 }).lempeng(0.7, 1.0, 0.05, 0.03, 0.02, W.putih, { x: 0.355, y: 0.535, z: 0.03, rx: -0.45 }).tempel('halaman', 0.6, 0.8, { x: -0.355, y: 0.546, z: 0.054, rx: -0.45 }).tempel('halaman', 0.6, 0.8, { x: 0.355, y: 0.546, z: 0.054, rx: -0.45 }),
	gerobak: () => {
		const j = new Jala().kotak(1.6, 0.66, 0.8, W.mangga, { y: 0.76, r: 0.06 }).kotak(1.7, 0.08, 0.9, W.putih, { y: 1.12, r: 0.03, n: 1 });
		for (const s of [-1, 1]) j.kotak(0.07, 0.85, 0.07, W.putih, { x: s * 0.72, y: 1.5, r: 0.02, n: 1 });
		for (let i = 0; i < 5; i++) j.kotak(0.38, 0.09, 1.02, i % 2 ? W.putih : W.iris, { x: -0.76 + i * 0.38, y: 1.95, r: 0.03, n: 1 });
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
		for (let i = 0; i < 6; i++) j.kotak(0.34, 0.06, 0.4, i % 2 ? W.putih : W.iris, { x: -0.85 + i * 0.34, y: 0.92, z: 0.72, rx: 0.4, r: 0.02, n: 1 });
		j.kotak(0.5, 0.62, 0.04, W.tinta, { y: 0.42, z: 0.6, r: 0.01, n: 1 });
		for (const s of [-1, 1]) j.kotak(0.44, 0.42, 0.04, W.langit, { x: s * 0.62, y: 0.46, z: 0.6, r: 0.01, n: 1, kilap: 0.9 });
		return j.kotak(1.1, 0.4, 0.1, W.bata, { y: 2.8, z: 0.2, r: 0.06 }).tempel('cabang', 0.8, 0.33, { y: 2.8, z: 0.255 });
	},
	logo: () => new Jala().lempeng(1.5, 1.5, 0.36, 0.4, 0.12, W.putih, { y: 0.75, q: 14, k: 6 }).tempel('Bt', 1.05, 1.05, { y: 0.75, z: 0.184 }),
	papanrak: () => new Jala().kotak(1, 0.05, 1, W.putih, { y: -0.025, z: 0, r: 0.02, n: 1, kilap: 0 })
};
