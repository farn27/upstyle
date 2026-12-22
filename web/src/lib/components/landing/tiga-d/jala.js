// @ts-nocheck — kode numerik/WebGL, tipe tidak dirinci
/**
 * jala.js — pembuat bentuk 3D prosedural (tanpa file model sama sekali).
 * Setiap benda di landing page dirakit dari kotak bulat, bentuk putar, tabung, dan pelat; hasilnya satu
 * buffer rapat (24 byte per titik) sehingga satu benda cukup digambar dengan satu perintah.
 */

/** Matriks 4×4 kolom-utama: T · Ry · Rx · Rz · S */
export function matriks(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, out = new Float32Array(16)) {
	const cx = Math.cos(rx), sX = Math.sin(rx), cy = Math.cos(ry), sY = Math.sin(ry), cz = Math.cos(rz), sZ = Math.sin(rz);
	out[0] = (cy * cz + sY * sX * sZ) * sx; out[1] = cx * sZ * sx; out[2] = (-sY * cz + cy * sX * sZ) * sx; out[3] = 0;
	out[4] = (-cy * sZ + sY * sX * cz) * sy; out[5] = cx * cz * sy; out[6] = (sY * sZ + cy * sX * cz) * sy; out[7] = 0;
	out[8] = sY * cx * sz; out[9] = -sX * sz; out[10] = cy * cx * sz; out[11] = 0;
	out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
	return out;
}

/** out = a · b */
export function kali(a, b, out = new Float32Array(16)) {
	for (let c = 0; c < 4; c++) {
		const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
		for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3;
	}
	return out;
}

/** '#rrggbb' → [r,g,b] 0..255 */
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const mat = (o = {}) => {
	const s = o.s ?? 1;
	return Array.isArray(s) ? matriks(o.x, o.y, o.z, o.rx, o.ry, o.rz, s[0], s[1], s[2]) : matriks(o.x, o.y, o.z, o.rx, o.ry, o.rz, s);
};

export class Jala {
	constructor() {
		/** @type {number[]} */ this.p = [];
		/** @type {number[]} */ this.n = [];
		/** @type {number[]} */ this.c = [];
		/** @type {number[]} */ this.i = [];
		/** @type {{ nama: string, titik: number[] }[]} */ this.label = [];
	}

	_titik(m, x, y, z, a, b, c, w, kilap) {
		this.p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
		const nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c;
		const l = Math.hypot(nx, ny, nz) || 1;
		this.n.push(nx / l, ny / l, nz / l);
		this.c.push(w[0], w[1], w[2], kilap * 255);
		return this.p.length / 3 - 1;
	}

	/** Kotak bersudut bulat, berpusat di (x,y,z). `kuncup` = perbandingan lebar sisi atas. */
	kotak(w, h, d, warna, o = {}) {
		const m = mat(o), wr = rgb(warna), kilap = o.kilap ?? 0.25;
		const r = Math.min(o.r ?? 0.05, w / 2, h / 2, d / 2), n = r < 0.001 ? 0 : (o.n ?? 3), kc = o.kuncup ?? 1;
		const H = [w / 2, h / 2, d / 2];
		const deret = (a) => (n === 0 ? [-a, a] : n === 1 ? [-a, r - a, a - r, a] : n === 3 ? [-a, r * 0.24 - a, r * 0.56 - a, r - a, a - r, a - r * 0.56, a - r * 0.24, a] : [-a, r * 0.42 - a, r - a, a - r, a - r * 0.42, a]);
		for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
			const u = (ax + 1) % 3, v = (ax + 2) % 3, du = deret(H[u]), dv = deret(H[v]), awal = this.p.length / 3;
			for (const a of du) for (const b of dv) {
				const q = [0, 0, 0]; q[ax] = sg * H[ax]; q[u] = a; q[v] = b;
				let nr = [0, 0, 0];
				if (n === 0) nr[ax] = sg;
				else {
					const dl = q.map((t, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, t)));
					nr = q.map((t, k) => t - dl[k]);
					const l = Math.hypot(...nr) || 1;
					nr = nr.map((t) => t / l);
					for (let k = 0; k < 3; k++) q[k] = dl[k] + nr[k] * r;
				}
				const f = kc === 1 ? 1 : 1 + (kc - 1) * (q[1] / h + 0.5);
				this._titik(m, q[0] * f, q[1], q[2] * f, nr[0], nr[1], nr[2], wr, kilap);
			}
			const k = dv.length;
			for (let a = 0; a < du.length - 1; a++) for (let b = 0; b < k - 1; b++) {
				const t = awal + a * k + b;
				this.i.push(t, t + 1, t + k, t + 1, t + k + 1, t + k);
			}
		}
		return this;
	}

	/** Bentuk putar dari profil [[jari, tinggi, warna?], …] dari bawah ke atas. */
	putar(profil, warna, o = {}) {
		const m = mat(o), seg = o.seg ?? 40, kilap = o.kilap ?? 0.35, busur = o.busur ?? Math.PI * 2;
		const nS = [];
		for (let j = 0; j < profil.length - 1; j++) {
			const dr = profil[j + 1][0] - profil[j][0], dy = profil[j + 1][1] - profil[j][1], l = Math.hypot(dr, dy) || 1;
			nS.push([dy / l, -dr / l]);
		}
		const halus = (a, b) => (a && b && a[0] * b[0] + a[1] * b[1] > 0.6 ? [a[0] + b[0], a[1] + b[1]] : b || a);
		for (let j = 0; j < nS.length; j++) {
			const wr = rgb(profil[j][2] || warna), awal = this.p.length / 3;
			const ujung = [halus(nS[j - 1], nS[j]), nS[j + 1] ? halus(nS[j + 1], nS[j]) : nS[j]];
			for (let s = 0; s <= seg; s++) {
				const a = (s / seg) * busur, c = Math.cos(a), t = Math.sin(a);
				for (let e = 0; e < 2; e++) {
					const [R, Y] = profil[j + e], [nr, ny] = ujung[e];
					this._titik(m, R * c, Y, R * t, nr * c, ny, nr * t, wr, kilap);
				}
			}
			for (let s = 0; s < seg; s++) { const t = awal + s * 2; this.i.push(t, t + 1, t + 2, t + 1, t + 3, t + 2); }
		}
		return this;
	}

	bola(r, warna, o = {}) {
		const k = o.cincin ?? 14, pr = [];
		for (let i = 0; i <= k; i++) { const a = -Math.PI / 2 + (i / k) * Math.PI; pr.push([Math.cos(a) * r, Math.sin(a) * r]); }
		return this.putar(pr, warna, { seg: 24, ...o });
	}

	/** Donat: lingkaran jari-jari r diputar sejauh R. `dari..sampai` memotong profil (untuk glasir). */
	donat(R, r, warna, o = {}) {
		const k = o.cincin ?? 18, a0 = o.dari ?? 0, a1 = o.sampai ?? Math.PI * 2, pr = [];
		for (let i = 0; i <= k; i++) { const a = a0 + ((a1 - a0) * i) / k; pr.push([R + Math.cos(a) * r, Math.sin(a) * r]); }
		return this.putar(pr, warna, { seg: 44, ...o });
	}

	/** Tabung mengikuti jalur titik. */
	tabung(jalur, r, warna, o = {}) {
		const m = mat(o), wr = rgb(warna), seg = o.seg ?? 14, kilap = o.kilap ?? 0.3, awal = this.p.length / 3;
		jalur.forEach((q, i) => {
			const a = jalur[Math.max(0, i - 1)], b = jalur[Math.min(jalur.length - 1, i + 1)];
			const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1;
			const T = t.map((x) => x / l), up = Math.abs(T[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
			let U = [T[1] * up[2] - T[2] * up[1], T[2] * up[0] - T[0] * up[2], T[0] * up[1] - T[1] * up[0]];
			const lu = Math.hypot(...U) || 1; U = U.map((x) => x / lu);
			const V = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]];
			for (let s = 0; s <= seg; s++) {
				const w = (s / seg) * Math.PI * 2, c = Math.cos(w), d = Math.sin(w);
				const N = [0, 1, 2].map((k) => U[k] * c + V[k] * d);
				this._titik(m, q[0] + N[0] * r, q[1] + N[1] * r, q[2] + N[2] * r, N[0], N[1], N[2], wr, kilap);
			}
		});
		const k = seg + 1;
		for (let i = 0; i < jalur.length - 1; i++) for (let s = 0; s < seg; s++) {
			const t = awal + i * k + s;
			this.i.push(t, t + 1, t + k, t + 1, t + k + 1, t + k);
		}
		return this;
	}

	/** Lempeng: persegi bersudut bulat (jari-jari R) dengan tepi melengkung halus b. Muka menghadap +z. */
	lempeng(w, h, d, R, b, warna, o = {}) {
		const m = mat(o), wr = rgb(warna), kilap = o.kilap ?? 0.35, q = o.q ?? 7, k = o.k ?? 3, tepi = [];
		b = Math.min(b, d / 2, R);
		[[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, u]) => { for (let i = 0; i <= q; i++) { const a = ((u + i / q) * Math.PI) / 2; tepi.push([sx * (w / 2 - R), sy * (h / 2 - R), Math.cos(a), Math.sin(a)]); } });
		const N = tepi.length, awal = this.p.length / 3, sudut = [];
		for (let i = 0; i <= k; i++) sudut.push((i / k) * (Math.PI / 2)); for (let i = 0; i <= k; i++) sudut.push(((1 + i / k) * Math.PI) / 2);
		sudut.forEach((t, i) => { const s = Math.sin(t), c = Math.cos(t), z = (i <= k ? 1 : -1) * (d / 2 - b) + b * c, r = R - b * (1 - s); for (const [x, y, ca, sa] of tepi) this._titik(m, x + ca * r, y + sa * r, z, ca * s, sa * s, c, wr, kilap); });
		for (let i = 0; i < sudut.length - 1; i++) for (let e = 0; e < N; e++) { const f = (e + 1) % N, t = awal + i * N; this.i.push(t + e, t + f, t + N + e, t + f, t + N + f, t + N + e); }
		for (const [s, t] of [[1, awal], [-1, awal + (sudut.length - 1) * N]]) { const c = this._titik(m, 0, 0, (s * d) / 2, 0, 0, s, wr, kilap); for (let e = 0; e < N; e++) this.i.push(c, t + e, t + ((e + 1) % N)); }
		return this;
	}

	/** Pelat tebal dari garis tepi 2D (bidang xy). */
	pelat(titik, tebal, warna, o = {}) {
		const m = mat(o), wr = rgb(warna), kilap = o.kilap ?? 0.25, z = tebal / 2, N = titik.length;
		const px = o.pusat ?? [titik.reduce((a, t) => a + t[0], 0) / N, titik.reduce((a, t) => a + t[1], 0) / N];
		for (const s of [1, -1]) {
			const awal = this._titik(m, px[0], px[1], s * z, 0, 0, s, wr, kilap);
			for (const [x, y] of titik) this._titik(m, x, y, s * z, 0, 0, s, wr, kilap);
			for (let i = 0; i < N; i++) this.i.push(awal, awal + 1 + i, awal + 1 + ((i + 1) % N));
		}
		for (let i = 0; i < N; i++) {
			const [ax, ay] = titik[i], [bx, by] = titik[(i + 1) % N], nx = by - ay, ny = ax - bx;
			const a = this._titik(m, ax, ay, z, nx, ny, 0, wr, kilap);
			this._titik(m, ax, ay, -z, nx, ny, 0, wr, kilap);
			this._titik(m, bx, by, z, nx, ny, 0, wr, kilap);
			this._titik(m, bx, by, -z, nx, ny, 0, wr, kilap);
			this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
		}
		return this;
	}

	/** Gambar datar (teks, layar) menghadap +z. `nama` = petak atlas atau 'layar'. */
	tempel(nama, w, h, o = {}) {
		const m = mat(o), titik = [];
		for (const [x, y] of [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]])
			titik.push(m[0] * x + m[4] * y + m[12], m[1] * x + m[5] * y + m[13], m[2] * x + m[6] * y + m[14]);
		this.label.push({ nama, titik, bulat: o.bulat ? [w / h, o.bulat / h] : null });
		return this;
	}

	/** Kemas ke buffer rapat: posisi float32×3, normal int16×4, warna uint8×4. */
	kemas() {
		const jml = this.p.length / 3, buf = new ArrayBuffer(jml * 24), f = new Float32Array(buf), b = new Int16Array(buf), u = new Uint8Array(buf);
		let minY = 1e9, maxY = -1e9, rad = 0, lx = 0, lz = 0;
		for (let k = 0; k < jml; k++) {
			const x = this.p[k * 3], y = this.p[k * 3 + 1], z = this.p[k * 3 + 2];
			f[k * 6] = x; f[k * 6 + 1] = y; f[k * 6 + 2] = z; lx = Math.max(lx, Math.abs(x)); lz = Math.max(lz, Math.abs(z));
			for (let a = 0; a < 3; a++) b[k * 12 + 6 + a] = Math.round(this.n[k * 3 + a] * 32767);
			for (let a = 0; a < 4; a++) u[k * 24 + 20 + a] = this.c[k * 4 + a];
			minY = Math.min(minY, y); maxY = Math.max(maxY, y); rad = Math.max(rad, Math.hypot(x, z));
		}
		const tengah = (minY + maxY) / 2;
		return { titik: buf, indeks: new Uint16Array(this.i), tengah, jari: Math.max(rad, (maxY - minY) / 2), luas: [lx, lz], label: this.label };
	}
}
