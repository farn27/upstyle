// @ts-nocheck — kode numerik/WebGL, tipe tidak dirinci
/**
 * pita.js — nota kasir panjang yang mengalir seperti kain, benang merah seluruh halaman.
 * Garis tengahnya kurva halus lewat beberapa titik kendali; tiap ruas punya pegas sendiri yang terdorong
 * kursor dan merambat ke tetangganya. Hanya ~200 titik per bingkai, jadi sangat murah.
 */
const N = 110;

export class Pita {
	/** @param {number[][]} jalur [x, y, z, puntir][] @param {{ lebar?: number, ulang?: number, alun?: number }} o */
	constructor(jalur, o = {}) {
		this.lebar = o.lebar ?? 0.62; this.ulang = o.ulang ?? 5; this.alun = o.alun ?? 0.1; this.t = o.fase ?? 0; this.denyutan = [];
		this.g = new Float32Array(N * 2); this.v = new Float32Array(N * 2); this.data = new Float32Array(N * 2 * 8); this.C = new Float32Array(N * 3);
		this.atur(jalur);
	}

	atur(jalur) {
		const J = [jalur[0], ...jalur, jalur[jalur.length - 1]], n = jalur.length - 1; this.dasar = new Float32Array(N * 4);
		for (let i = 0; i < N; i++) {
			const u = (i / (N - 1)) * n, k = Math.min(n - 1, Math.floor(u)), f = u - k;
			for (let a = 0; a < 4; a++) { const [p, q, r, s] = [J[k][a], J[k + 1][a], J[k + 2][a], J[k + 3][a]]; this.dasar[i * 4 + a] = 0.5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f * f + (3 * q - p - 3 * r + s) * f * f * f); }
		}
		// panjang sebenarnya, supaya cetakan di kertas tidak melar
		this.jarak = new Float32Array(N);
		for (let i = 1; i < N; i++) this.jarak[i] = this.jarak[i - 1] + Math.hypot(this.dasar[i * 4] - this.dasar[i * 4 - 4], this.dasar[i * 4 + 1] - this.dasar[i * 4 - 3], this.dasar[i * 4 + 2] - this.dasar[i * 4 - 2]);
		this.susun();
	}

	/** Gelombang yang berjalan di sepanjang pita. */
	denyut(kuat = 1) { if (this.denyutan.length < 4) this.denyutan.push([-0.1, kuat]); }

	langkah(dt, diam, kursor, p) {
		const { g, v, C } = this, V = p.V; let hidup = this.denyutan.length > 0 || diam;
		if (diam || this.denyutan.length) this.t += dt;
		for (const d of this.denyutan) d[0] += dt * 0.6; this.denyutan = this.denyutan.filter((d) => d[0] < 1.15);
		for (let i = 0; i < N; i++) {
			let tx = 0, ty = 0;
			if (kursor) {
				const x = C[i * 3], y = C[i * 3 + 1], z = C[i * 3 + 2], w = V[3] * x + V[7] * y + V[11] * z + V[15];
				const dx = ((V[0] * x + V[4] * y + V[8] * z + V[12]) / w * 0.5 + 0.5) * p.lebar - kursor[0], dy = (0.5 - (V[1] * x + V[5] * y + V[9] * z + V[13]) / w * 0.5) * p.tinggi - kursor[1];
				const R = 110, e = Math.exp(-(dx * dx + dy * dy) / (R * R)) * 0.34, l = Math.hypot(dx, dy) || 1; tx = (dx / l) * e; ty = (-dy / l) * e;
			}
			for (let a = 0; a < 2; a++) {
				const k = i * 2 + a, kiri = g[Math.max(0, i - 1) * 2 + a], kanan = g[Math.min(N - 1, i + 1) * 2 + a];
				v[k] += (((a ? ty : tx) - g[k]) * 16 + (kiri + kanan - 2 * g[k]) * 260 - v[k] * 5) * dt;
			}
		}
		for (let k = 0; k < N * 2; k++) { g[k] += v[k] * dt; if (Math.abs(v[k]) > 0.004) hidup = true; }
		this.susun(); return hidup;
	}

	susun() {
		const { dasar: B, g, C, data: D, t, lebar } = this;
		for (let i = 0; i < N; i++) {
			const s = i / (N - 1), am = this.alun; let y = Math.sin(s * 8.5 - t * 0.55) * am, z = Math.cos(s * 6.2 - t * 0.42) * am * 1.3;
			for (const [f, k] of this.denyutan) { const e = Math.exp(-((s - f) ** 2) * 90) * 0.26 * k; y += e; z += e * 0.7; }
			C[i * 3] = B[i * 4] + g[i * 2]; C[i * 3 + 1] = B[i * 4 + 1] + y + g[i * 2 + 1]; C[i * 3 + 2] = B[i * 4 + 2] + z;
		}
		for (let i = 0; i < N; i++) {
			const a = Math.max(0, i - 1) * 3, b = Math.min(N - 1, i + 1) * 3; let tx = C[b] - C[a], ty = C[b + 1] - C[a + 1], tz = C[b + 2] - C[a + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
			// arah lebar: tegak lurus jalur, diputar sebesar puntir
			let ux = ty, uy = -tx; const lu = Math.hypot(ux, uy) || 1; ux /= lu; uy /= lu;
			const wx = -tz * uy, wy = tz * ux, wz = tx * uy - ty * ux, q = B[i * 4 + 3] + Math.sin(i * 0.05 - t * 0.4) * this.alun * 1.4, c = Math.cos(q), d = Math.sin(q);
			const ax = ux * c + wx * d, ay = uy * c + wy * d, az = wz * d, nx = ay * tz - az * ty, ny = az * tx - ax * tz, nz = ax * ty - ay * tx;
			for (let e = 0; e < 2; e++) {
				const k = (i * 2 + e) * 8, r = (e - 0.5) * lebar;
				D[k] = C[i * 3] + ax * r; D[k + 1] = C[i * 3 + 1] + ay * r; D[k + 2] = C[i * 3 + 2] + az * r; D[k + 3] = nx; D[k + 4] = ny; D[k + 5] = nz; D[k + 6] = e ? 0 : 1; D[k + 7] = this.jarak[i] / (lebar * 4);
			}
		}
	}
}
