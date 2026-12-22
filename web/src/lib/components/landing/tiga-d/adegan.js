// @ts-nocheck — kode numerik/WebGL, tipe tidak dirinci
/** adegan.js — susunan benda, kamera, dan tingkah laku tiap bagian halaman. */
import { benda as B } from './mesin.js';

const jepit = (x, a, b) => Math.max(a, Math.min(b, x));
const ke = (a, b, dt, k = 8) => a + (b - a) * (1 - Math.exp(-dt * k));
const putarPelan = (v) => (b, t) => { b.ry = t * v; };
const apung = (y, r = 0.08, v = 1.6, f = 0) => (b, t) => { b.y = y + Math.sin(t * v + f) * r; };

/** Pembuka: deretan usaha di depan kios. Geser untuk melihat sisi lain, ketuk dagangan untuk "menjual". */
export function pembuka(opsi) {
	const hp = B('hp', 1.62, 0.6, { ry: -0.32, rx: -0.08, s: 1.08, tex: '/landing/3d/hp-beranda.webp' });
	const jual = { kopi: B('kopi', -1.3, 1.0, { s: 1.05 }), donat: B('donat', -2.25, 1.15, { ry: 0.4 }), esteh: B('esteh', 0.42, 1.12, {}) };
	const terbang = [0, 1, 2].map(() => B('koin', 0, 0, { ada: 0, tada: 0, sembunyi: true, reaktif: false, bayang: true, s: 0.8, f: -1 }));
	return {
		kamera: { target: [0.1, 1.32, 0], tinggi: 4.1, arah: [0, 0.27], ayun: 0.28, fov: 26 }, bayangan: [0.212, 0.141, 0.678], pan: true,
		benda: [
			B('kios', -0.1, -0.75, { s: 1.08, goyang: 0.05 }), hp, jual.kopi, jual.donat, jual.esteh,
			B('koin', 0.98, 1.5, { s: 0.8, ry: 0.5, diam: putarPelan(1.1) }), B('tumpuk', 2.5, 1.15, { s: 0.95 }),
			B('kasir', -3.35, 0, { ry: 0.38, s: 1.2 }), B('pot', -2.2, -0.75, { s: 1.15 }), B('stok', -5.0, -0.35, { ry: 0.45, s: 1.15 }), B('kalkulator', -4.55, 1.2, { ry: 0.5, rx: -0.3, s: 0.8 }), B('truk', -7.1, -0.35, { ry: 0.42, s: 1.2 }), B('kardus', -6.05, 1.2, { ry: -0.3, s: 0.72 }),
			B('grafik', 3.45, -0.45, { ry: -0.28, s: 1.25 }), B('naik', 3.5, -0.9, { y: 1.75, ry: -0.3, s: 0.85, bayang: false, diam: apung(1.75) }), B('jam', 4.15, 1.15, { ry: -0.4, s: 0.85 }), B('buku', 5.05, -0.1, { ry: -0.5, s: 1.1 }), B('tas', 6.25, -0.3, { ry: -0.35, s: 1.2 }), B('megafon', 5.75, 1.3, { ry: -2.5, s: 0.95 }), B('chat', 7.6, -0.2, { ry: -0.5, s: 1.05 }),
			...terbang
		],
		tata(asp) { this.kamera.tinggi = asp < 1.2 ? 4.2 : 4.1; this.batas = Math.max(0, 7.6 - (this.kamera.tinggi * asp) / 2); this.kamera.target[0] = asp < 1.2 ? 0.12 : 0.1; },
		geser(awal, dx, p) { return jepit(awal - dx * this.kamera.tinggi * (p.lebar / p.tinggi), -this.batas, this.batas); },
		ketuk(b, p) { const n = Object.keys(jual).find((k) => jual[k] === b); if (n) this.jual(n, p); else if (b.model === 'truk') b.maju = 1; },
		/** @param {string} n @param {any} p */
		jual(n, p) {
			const b = jual[n]; if (!b.lompat && !b.vl) p.sentak(b);
			const k = terbang.find((x) => x.f < 0);
			if (k) { k.f = 0; k.dari = [b.x, 1.1, b.z]; k.ada = k.tada = 1; }
			opsi.lapor('terjual', n); p.bangun();
		},
		perbarui(dt) {
			let h = false;
			for (const k of terbang) if (k.f >= 0) {
				h = true; k.f += dt / 0.75; const f = Math.min(1, k.f), e = f * f * (3 - 2 * f), [x, y, z] = k.dari;
				k.x = x + (hp.x - x) * e; k.z = z + (hp.z + 0.1 - z) * e; k.y = y + (1.3 - y) * e + Math.sin(f * Math.PI) * 1.5; k.ry = f * 9; k.s = 0.8 * (1 - Math.max(0, f - 0.8) * 4);
				if (f >= 1) { k.f = -1; k.ada = k.tada = 0; k.va = 0; hp.vl = 2.2; hp.lompat = 0.001; hp.vp = -2; }
			}
			for (const b of this.benda) if (b.model === 'truk') { b.maju = Math.max(0, (b.maju || 0) - dt * 0.7); const j = Math.sin(b.maju * Math.PI); b.x = -7.1 + j * 0.9; b.z = -0.35 - j * 0.4; if (b.maju > 0) h = true; }
			return h;
		}
	};
}

/** Cara kerja: laptop membuka dan berganti layar mengikuti guliran. */
export function cerita() {
	const lap = B('laptop', 0, 0, { goyang: 0.06 }), tutup = B('tutup', 0, -0.92, { y: 0.1, rx: 1.5, induk: lap, reaktif: false, tex: '/landing/3d/web-kasir.webp' });
	const G = [
		[B('kopi', -1.95, 1.1), B('donat', 1.75, 1.45, { ry: 0.5 }), B('koin', 2.1, 0.5, { diam: putarPelan(1.3) })],
		[B('struk', -1.95, 0.7, { ry: 0.35, rx: -0.12, s: 1.15 }), B('kalkulator', 1.95, 0.9, { ry: -0.4, rx: -0.15 }), B('tumpuk', 1.2, 1.7, { s: 0.8 })],
		[B('hp', 1.9, 0.9, { ry: -0.35, rx: -0.1, s: 0.95, tex: '/landing/3d/hp-dasbor.webp' }), B('jam', -1.95, 0.9, { ry: 0.35 }), B('kopi', -1.15, 1.7, { s: 0.7 })],
		[B('grafik', -1.8, 1.25, { ry: 0.3, s: 1.05 }), B('naik', 2.0, 0.9, { s: 0.95, ry: -0.3, y: 0.15, diam: apung(0.2, 0.07) }), B('tumpuk', 1.3, 1.75, { s: 0.7 })]
	];
	const LAYAR = ['web-kasir', 'web-riwayat', 'web-dasbor', 'web-laporan'].map((n) => `/landing/3d/${n}.webp`);
	G.slice(1).flat().forEach((b) => { b.ada = b.tada = 0; });
	const asal = G.flat().map((b) => [b, b.x, b.z]);
	return {
		kamera: { target: [0, 0.78, 0.35], tinggi: 3.3, lebar: 5.2, arah: [0, 0.3], ayun: 0.35, fov: 26 }, bayangan: [0.845, 0.82, 0.93], gulir: true, masuk: false, riak: true, i: -1, maju: 0, muat: LAYAR.concat('/landing/3d/hp-dasbor.webp'),
		benda: [lap, tutup, ...G.flat()],
		tata(asp) { const s = asp < 1.5; this.kamera.lebar = s ? 4.7 : 6.1; for (const [b, x, z] of asal) { b.x = s ? x * 0.72 : x; b.z = s ? z + 0.55 : z; } this.kamera.target[2] = s ? 0.6 : 0.35; },
		perbarui(dt, t, p, diam) {
			const i = jepit(Math.floor(this.maju * 3.999), 0, 3);
			if (i !== this.i) { this.i = i; tutup.tex = LAYAR[i]; if (this.siap) { lap.vp = -1.6; lap.vl = 1.5; lap.lompat = 0.001; } this.siap = true; G.forEach((g, k) => g.forEach((b, n) => { b.tada = k === i ? 1 : 0; b.tunda = k === i ? 0.05 + n * 0.07 : 0; if (!diam && k !== i) b.va = 0; })); }
			const buka = -0.2 + 1.7 * (1 - jepit(this.buka ?? 1, 0, 1)), yaw = (this.maju - 0.5) * -0.55, d = Math.abs(buka - tutup.rx) + Math.abs(yaw - lap.ry);
			tutup.rx = ke(tutup.rx, buka, dt, 7); lap.ry = ke(lap.ry, yaw, dt, 7);
			return d > 0.004;
		}
	};
}

/** Rak modul: satu benda per modul, kamera sejajar supaya pas dengan tombol di atasnya. */
export function rak(opsi) {
	const M = [['kasir', 0.92], ['buku', 1.1], ['stok', 1], ['truk', 0.78], ['jam', 1.12], ['gaji', 1.18], ['sasaran', 1.25], ['tas', 1.05], ['cabang', 1.0], ['chat', 1.15], ['megafon', 1.2], ['kalkulator', 1.15]];
	const isi = M.map(([m, s], k) => B(/** @type {string} */ (m), 0, 0, { s, s0: s, ry: m === 'megafon' ? -2.6 : -0.32, ry0: m === 'megafon' ? -2.6 : -0.32, k }));
	const papan = [0, 1, 2, 3].map(() => B('papanrak', 0, 0, { reaktif: false, bayang: false }));
	return {
		kamera: { orto: true, target: [0, 0, 0], arah: [0, 0.2], ayun: 0.05, lebar: 12, tinggi: 4 }, bayangan: [0.86, 0.79, 0.62], redup: [0.72, 0.55, 0.6], benda: [...papan, ...isi], pilih: 0,
		tata(asp, p) {
			const kol = p.lebar >= 720 ? 6 : 3, bar = 12 / kol, K = this.kamera, c = Math.cos(0.2);
			K.lebar = (kol * 2 * p.lebar) / Math.min(p.lebar, 1240); K.tinggi = K.lebar / asp; const t = K.tinggi / bar, dasar = 0.36;
			isi.forEach((b, k) => { const br = Math.floor(k / kol); b.x = ((k % kol) - (kol - 1) / 2) * 2; b.y = b.lantai = ((bar / 2 - br - 1 + dasar) * t) / c; });
			papan.forEach((b, r) => { b.y = ((bar / 2 - r - 1 + dasar) * t) / c; b.z = -0.75; b.skala = [K.lebar + 1, 2.9]; b.sembunyi = r >= bar; b.ada = b.tada = r < bar ? 1 : 0; });
		},
		/** Dipilih lewat tombol @param {number} k @param {any} p */
		ambil(k, p) { this.pilih = k; p.sentak(isi[k]); },
		ketuk(b) { if (b.k != null) opsi.lapor('pilih', b.k); },
		perbarui(dt, t, p, diam) {
			let h = false;
			for (const b of isi) { const s = b.k === this.pilih ? b.s0 * 1.2 : b.s0; if (Math.abs(s - b.s) > 0.003) h = true; b.s = ke(b.s, s, dt, 10); const r = b.k === this.pilih && diam ? b.ry0 + Math.sin(t * 1.4) * 0.45 : b.ry0; if (Math.abs(r - b.ry) > 0.004) h = true; b.ry = ke(b.ry, r, dt, 6); }
			return h;
		}
	};
}

/** Asisten: robot yang menoleh ke kursor, atau ke percakapan. */
export function asisten() {
	const r = B('robot', 0, 0, { goyang: 0.1 }), kp = B('kepala', 0, 0, { y: 1.16, induk: r, reaktif: false });
	const m = [-1, 1].map((s) => B('mata', s * 0.24, 0.49, { y: 0.6, induk: kp, reaktif: false, bayang: false }));
	const l = B('lengan', 0.46, 0, { y: 0.98, induk: r, reaktif: false }), k = B('lengan', -0.46, 0, { y: 0.98, ry: Math.PI, induk: r, reaktif: false });
	return {
		kamera: { target: [0, 1.32, 0], tinggi: 3.5, lebar: 4.3, arah: [0, 0.16], ayun: 0.2, fov: 26 }, bayangan: [0.075, 0.045, 0.24], redup: [0.6, 0.55, 0.95], kedip: 2, tatap: [0.5, 0], lambai: 1.6,
		benda: [r, kp, ...m, l, k, B('chat', -1.5, -0.7, { y: 1.55, s: 0.75, ry: 0.4, bayang: false, diam: apung(1.55, 0.09) }), B('grafik', 1.55, -0.3, { s: 0.8, ry: -0.4 }), B('koin', -1.45, 0.7, { s: 0.75, ry: 0.4, diam: putarPelan(1.2) }), B('struk', 1.5, 0.85, { s: 0.62, ry: -0.35, rx: -0.1 }), B('tumpuk', -1.0, 1.15, { s: 0.5 })],
		tata(asp) { this.kamera.tinggi = asp > 1.35 ? 3.2 : 3.5; },
		ketuk(b) { if (b === r) this.lambai = 1.6; },
		/** @param {number} kuat @param {any} p */
		sapa(kuat, p) { if (kuat > 0.6) this.lambai = 1.4; p.sentak(r, kuat); },
		perbarui(dt, t, p, diam) {
			const c = p.cam, ada = Math.abs(c[0]) + Math.abs(c[1]) > 0.02, ty = ada ? c[0] * 1.5 : this.tatap[0], tx = ada ? c[1] * 0.7 : this.tatap[1], d = Math.abs(ty - kp.ry) + Math.abs(tx - kp.rx);
			kp.ry = ke(kp.ry, jepit(ty, -0.9, 0.9), dt, 6); kp.rx = ke(kp.rx, jepit(tx, -0.4, 0.4), dt, 6);
			this.lambai = Math.max(0, this.lambai - dt); l.rz = ke(l.rz, this.lambai > 0 ? 2.3 + Math.sin(this.lambai * 14) * 0.35 : 0, dt, 12); k.rz = 0;
			if (diam) { this.kedip -= dt; if (this.kedip < 0) this.kedip = 2.2 + Math.random() * 2.5; for (const x of m) x.sy = this.kedip < 0.14 ? 0.12 : 1; kp.y = 1.16 + Math.sin(t * 1.9) * 0.02; } else for (const x of m) x.sy = 1;
			return d > 0.01 || this.lambai > 0 || Math.abs(l.rz) > 0.01;
		}
	};
}

/** Deret HP yang diputar dengan geseran. */
export function ponsel(opsi) {
	const isi = opsi.layar.map((n, i) => B('hp', 0, 0, { tex: `/landing/3d/${n}.webp`, i, goyang: 0.05 }));
	return {
		kamera: { target: [0, 1.02, 0], tinggi: 2.55, arah: [0, 0.1], ayun: 0.2, fov: 24 }, bayangan: [0.78, 0.745, 0.98], masuk: false, riak: false, benda: isi, aktif: -1, awal: opsi.awal, muat: isi.map((b) => b.tex),
		geser: (awal, dx, p) => jepit(awal - dx * (p.lebar < 700 ? 1.7 : 4), -0.4, isi.length - 0.6),
		lepas(p) { p.tgeser = jepit(Math.round(p.tgeser), 0, isi.length - 1); },
		ketuk(b, p) { p.tgeser = b.i; },
		/** @param {number} i @param {any} p */
		keLayar(i, p) { p.tgeser = i; },
		perbarui(dt, t, p) {
			const a = jepit(Math.round(p.geser), 0, isi.length - 1); if (a !== this.aktif) { this.aktif = a; opsi.lapor('ganti', a); }
			for (const b of isi) { const o = b.i - p.geser, q = Math.abs(o), e = Math.min(1, q); b.x = Math.sign(o) * (e * 1.12 + Math.max(0, q - 1) * 0.86); b.z = -e * 0.75 - Math.max(0, q - 1) * 0.3; b.ry = -Math.sign(o) * e * 0.62; }
			return false;
		}
	};
}

const kecil = (isi, tinggi, lebar, bayangan, y = tinggi * 0.42) => () => ({ kamera: { target: [0, y, 0], tinggi, lebar, arah: [-0.3, 0.26], ayun: 0.5, fov: 26 }, bayangan, benda: isi() });
const TERANG = [0.86, 0.838, 0.94], TERANG2 = [0.8, 0.77, 0.93];
export const harga1 = kecil(() => [B('gerobak', 0, 0), B('koin', 1.15, 0.75, { s: 0.7, diam: putarPelan(1.2) }), B('kopi', -1.05, 0.7, { s: 0.55 })], 2.8, 3.4, TERANG, 0.98);
export const harga2 = kecil(() => [B('toko', 0, -0.2, { s: 0.92 }), B('pot', -1.35, 0.7, { s: 0.7 }), B('tas', 1.2, 0.95, { s: 0.55 })], 3.1, 3.9, TERANG, 1.18);
export const harga3 = kecil(() => [B('gedung', -0.1, -0.2), B('truk', 0.75, 1.25, { s: 0.55, ry: 0.2 }), B('pot', -1.35, 0.8, { s: 0.65 })], 3.8, 4.1, TERANG, 1.35);
export const aman1 = kecil(() => [B('gembok', 0, 0, { s: 1.15 }), B('cabang', -0.75, -0.95, { s: 0.7 })], 2.4, 3, TERANG2, 0.74);
export const aman2 = kecil(() => [B('kunci', -0.35, 0, { s: 1.1, rx: -0.12 }), B('kartu', 0.75, 0.55, { s: 0.75, ry: -0.2 })], 2.4, 3, TERANG2, 0.7);
export const aman3 = kecil(() => [B('perisai', 0.45, 0.1, { s: 1.1 }), B('jurnal', -0.75, 0.55, { s: 0.75, ry: 0.1 })], 2.4, 3, TERANG2, 0.7);

/** Penutup: semua barang berjatuhan mengelilingi logo. */
export function penutup() {
	const I = [['logo', 0, -0.4, 0, 1.15], ['kopi', -1.35, 0.7, 0], ['koin', 1.05, 1.15, 0.5, 0.85], ['hp', 1.75, 0.1, -0.4, 0.95, '/landing/3d/hp-beranda.webp'], ['donat', -0.55, 1.35, 0.4, 0.9], ['kardus', -2.3, -0.6, 0.5, 1.1], ['tas', 2.85, -0.5, -0.4], ['buku', -3.2, 0.3, 0.5], ['jam', 3.3, 0.8, -0.4], ['tumpuk', 0.35, 1.6, 0, 0.6], ['gembok', -2.35, 1.1, 0.4, 0.8], ['kasir', -4.5, -0.3, 0.45], ['truk', 4.9, -0.4, -0.3], ['kalkulator', 2.4, 1.25, -0.5, 0.75], ['megafon', -3.9, 1.3, -0.3, 0.8], ['grafik', 6.5, 0.2, -0.4], ['kios', -6.6, -0.6, 0.45], ['pot', 4.4, 1.3, 0, 0.9], ['esteh', -5.2, 1.2, 0]];
	return { kamera: { target: [0, 0.85, 0], tinggi: 3.0, arah: [0, 0.3], ayun: 0.3, fov: 26 }, bayangan: [0.212, 0.141, 0.678], benda: I.map(([m, x, z, r = 0, s = 1, tex = null]) => B(String(m), +x, +z, { ry: r, s, tex, diam: m === 'koin' ? putarPelan(1.1) : null })) };
}
