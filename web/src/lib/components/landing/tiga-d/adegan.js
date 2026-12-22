// @ts-nocheck — kode numerik/WebGL, tipe tidak dirinci
/** adegan.js — susunan benda, kamera, dan tingkah laku tiap bagian halaman. Semua gerak pelan dan meluncur. */
import { benda as B } from './mesin.js';
import { Pita } from './pita.js';

const jepit = (x, a, b) => Math.max(a, Math.min(b, x));
const ke = (a, b, dt, k = 8) => a + (b - a) * (1 - Math.exp(-dt * k));
/** Melayang: naik-turun dan menoleh sangat pelan, tiap benda dengan iramanya sendiri. */
const layang = (f = 0, r = 0.06, p = 0.12) => (b, t) => { b.y0 ??= b.y; b.ry0 ??= b.ry; b.y = b.y0 + Math.sin(t * 0.7 + f) * r; b.ry = b.ry0 + Math.sin(t * 0.45 + f * 1.7) * p; };
const TINTA = [0.2, 0.17, 0.3];
const orbit = { orbit: true, geser: (awal, dx) => jepit(awal - dx * 1.6, -0.7, 0.7), lepas(p) { p.tgeser = 0; } };

/** Pembuka: HP di tengah, benda usaha melayang, pita nota mengalir melewatinya. */
export function pembuka() {
	const L = (m, x, y, z, o = {}) => B(m, x, z, { y, dalam: 0.2 + z * 0.08, diam: layang(x * 2.1 + y), ...o });
	const benda = [
		L('hp', 0.1, 0.5, 0.1, { ry: -0.42, rz: 0.1, rx: -0.06, s: 1.5, tex: '/landing/3d/hp-beranda.webp', diam: layang(0, 0.045, 0.05) }),
		L('kopi', -1.75, 0.12, 0.75, { s: 1.02, rz: 0.12, rx: 0.1 }), L('kalkulator', 1.95, 0.3, 0.55, { ry: -0.5, rz: -0.16, s: 0.98 }), L('koin', -1.02, 2.55, 0.75, { ry: 0.6, rz: 0.2, s: 0.78 }), L('koin', 1.5, 1.72, 0.95, { ry: -0.7, rx: 0.3, s: 0.52 }),
		L('tas', -2.3, 1.72, -0.7, { ry: 0.45, rz: 0.1, s: 0.98 }), L('buku', 2.0, 2.4, -0.6, { ry: -0.45, rz: -0.2, s: 0.92 }), L('jam', 3.15, 1.35, -0.8, { ry: -0.5, s: 0.86 }), L('stok', -3.35, 0.35, -0.7, { ry: 0.5, rz: -0.06, s: 0.95 }),
		L('kartu', -2.95, 3.0, -1.2, { ry: 0.5, rz: -0.18, rx: 0.2, s: 0.85 }), L('donat', 0.95, 0.12, 1.55, { rx: 0.85, rz: 0.3, s: 0.72 }), L('grafik', 3.7, 0.25, -0.9, { ry: -0.5, s: 0.9 }), L('gembok', 3.1, 3.05, -1.5, { ry: -0.4, rz: 0.14, s: 0.72 })
	];
	const lebar = [[-4.6, 3.9, -1.6, 0.5], [-2.5, 3.2, -0.9, 0.1], [-1.0, 1.75, -0.75, 0.5], [0.3, 1.15, -1.0, 1.1], [1.55, 1.3, -0.35, 0.7], [1.75, 0.95, 0.85, 0.2], [0.55, 0.85, 1.35, -0.25], [-0.85, 0.9, 1.05, 0.0], [-1.9, 0.6, 1.4, 0.4], [-3.6, 0.7, 1.2, 0.2]];
	// layar lebar: benda di kiri menyingkir supaya judul terbaca, pita masuk dari atas dan keluar di bawah tombol
	const lega = [[-2.2, 5.3, -1.6, 0.3], [-1.35, 4.1, -1.1, 0.0], [-0.95, 2.75, -0.8, 0.35], [0.2, 1.5, -1.0, 1.0], [1.5, 1.35, -0.35, 0.7], [1.75, 0.95, 0.85, 0.2], [0.6, 0.72, 1.3, -0.25], [-0.8, 0.45, 1.0, 0.05], [-2.4, -0.02, 0.9, 0.4], [-4.2, 0.12, 0.8, 0.15], [-6.6, -0.5, 0.6, 0.3]];
	const tempat = { kopi: [-0.86, 0.78], tas: [-1.86, 2.98], kartu: [-3.7, 3.1], stok: [-12, 3], koin: [-0.98, 2.42], kalkulator: [1.72, 0.3] }, asal = benda.map((b) => [b, b.x, b.y, tempat[b.model]]);
	asal[4][3] = null;
	const pita = new Pita(lebar, { lebar: 0.66 });
	return {
		...orbit, kamera: { target: [0.15, 1.72, 0], tinggi: 4.5, arah: [0, 0.12], ayun: 0.22, fov: 24 }, bayangan: TINTA, pekat: 0.3, benda, pita,
		tata(asp) { const K = this.kamera; const s = asp < 1.3; K.tinggi = s ? 4.4 : 4.5; K.lebar = s ? 4.25 : 0; K.target[0] = s ? 0.05 : -1.55; pita.atur(s ? lebar : lega); for (const [b, x, y, t] of asal) { b.x = !s && t ? t[0] : x; b.y0 = b.y = !s && t ? t[1] : y; if (b.model === 'tas') b.s = s ? 0.98 : 0.74; } }
	};
}

/** Cara kerja: laptop membuka dan berganti layar mengikuti guliran. */
export function cerita() {
	const lap = B('laptop', 0, 0, { dalam: 0.05 }), tutup = B('tutup', 0, -0.95, { y: 0.085, rx: 1.5, induk: lap, reaktif: false, tex: '/landing/3d/web-kasir.webp' });
	const G = [
		[B('kopi', -2.0, 0.95, { s: 0.95 }), B('donat', 1.95, 1.2, { s: 0.85 })],
		[B('kalkulator', 1.95, 0.75, { y: 0.5, ry: -0.45, rx: -0.12, diam: layang(1) }), B('tumpuk', -1.95, 1.05, { s: 0.85 }), B('koin', -1.35, 1.55, { s: 0.6, ry: 0.5 })],
		[B('hp', 1.95, 0.7, { y: 0.25, ry: -0.4, rz: 0.05, s: 0.98, tex: '/landing/3d/hp-dasbor.webp', diam: layang(2) }), B('jam', -1.95, 0.8, { ry: 0.4, s: 0.95 })],
		[B('grafik', -1.85, 1.1, { ry: 0.35, s: 1.0 }), B('sasaran', 1.95, 0.8, { ry: -0.4, s: 0.95 })]
	];
	const LAYAR = ['web-kasir', 'web-riwayat', 'web-dasbor', 'web-laporan'].map((n) => `/landing/3d/${n}.webp`);
	G.slice(1).flat().forEach((b) => { b.ada = b.tada = 0; });
	const asal = G.flat().map((b) => [b, b.x, b.z]);
	return {
		kamera: { target: [0, 0.85, 0.3], tinggi: 3.3, lebar: 5.2, arah: [0, 0.24], ayun: 0.25, fov: 24 }, bayangan: TINTA, masuk: false, i: -1, maju: 0, muat: LAYAR.concat('/landing/3d/hp-dasbor.webp'),
		benda: [lap, tutup, ...G.flat()],
		tata(asp) { const s = asp < 1.5; this.kamera.lebar = s ? 4.7 : 5.7; for (const [b, x, z] of asal) { b.x = s ? x * 0.74 : x; b.z = s ? z + 0.6 : z; } this.kamera.target[2] = s ? 0.6 : 0.3; },
		perbarui(dt) {
			const i = jepit(Math.floor(this.maju * 3.999), 0, 3);
			if (i !== this.i) { this.i = i; tutup.tex = LAYAR[i]; G.forEach((g, k) => g.forEach((b, n) => { b.tada = k === i ? 1 : 0; b.tunda = k === i ? 0.22 + n * 0.12 : 0; })); }
			const buka = -0.2 + 1.7 * (1 - jepit(this.buka ?? 1, 0, 1)), yaw = (this.maju - 0.5) * -0.5, d = Math.abs(buka - tutup.rx) + Math.abs(yaw - lap.ry);
			tutup.rx = ke(tutup.rx, buka, dt, 4.5); lap.ry = ke(lap.ry, yaw, dt, 4);
			return d > 0.003;
		}
	};
}

/** Rak modul: satu benda per modul, kamera sejajar supaya pas dengan tombol di atasnya. */
export function rak(opsi) {
	const M = [['kasir', 0.98], ['buku', 1.08], ['stok', 1.02], ['truk', 0.76], ['jam', 1.2], ['gaji', 1.16], ['sasaran', 1.18], ['tas', 1.05], ['cabang', 1.0], ['chat', 1.16], ['megafon', 1.18], ['kalkulator', 1.14]];
	const isi = M.map(([m, s], k) => B(/** @type {string} */ (m), 0, 0, { s, s0: s, naik: 0, dalam: 0, ry: m === 'megafon' ? -2.6 : -0.36, ry0: m === 'megafon' ? -2.6 : -0.36, k }));
	const papan = [0, 1, 2, 3].map(() => B('papanrak', 0, 0, { reaktif: false, bayang: false }));
	return {
		kamera: { orto: true, target: [0, 0, 0], arah: [0, 0.17], ayun: 0.03, lebar: 12, tinggi: 4 }, bayangan: TINTA, pekat: 0.36, benda: [...papan, ...isi], pilih: 0,
		tata(asp, p) {
			const kol = p.lebar >= 720 ? 6 : 3, bar = 12 / kol, K = this.kamera, c = Math.cos(0.17);
			K.lebar = (kol * 2 * p.lebar) / Math.min(p.lebar, 1240); K.tinggi = K.lebar / asp; const t = K.tinggi / bar, dasar = 0.36;
			isi.forEach((b, k) => { const br = Math.floor(k / kol); b.x = ((k % kol) - (kol - 1) / 2) * 2; b.lantai = ((bar / 2 - br - 1 + dasar) * t) / c; b.y = b.lantai + b.naik; });
			papan.forEach((b, r) => { b.y = ((bar / 2 - r - 1 + dasar) * t) / c; b.z = -0.6; b.skala = [K.lebar + 1, 2.7]; b.sembunyi = r >= bar; b.ada = b.tada = r < bar ? 1 : 0; });
		},
		/** Dipilih lewat tombol @param {number} k @param {any} p */
		ambil(k, p) { this.pilih = k; p.sentak(isi[k]); },
		ketuk(b) { if (b.k != null) { this.pilih = b.k; opsi.lapor('pilih', b.k); } },
		perbarui(dt, t, p, diam) {
			let h = false;
			for (const b of isi) {
				const ini = b.k === this.pilih, n = ini ? 0.16 : 0, r = ini && diam ? b.ry0 + Math.sin(t * 0.7) * 0.35 : b.ry0;
				if (Math.abs(n - b.naik) > 0.002 || Math.abs(r - b.ry) > 0.003) h = true;
				b.naik = ke(b.naik, n, dt, 4); b.y = b.lantai + b.naik; b.ry = ke(b.ry, r, dt, 2.5);
			}
			return h;
		}
	};
}

/** Asisten: percakapan masuk, lalu mengalir keluar sebagai nota. */
export function asisten() {
	const chat = B('chat', -0.95, 0.35, { y: 1.35, ry: 0.42, s: 1.12, bayang: false, diam: layang(0, 0.07) });
	const pita = new Pita([[-1.2, 2.15, -0.9, 0.3], [-0.55, 1.85, -0.35, 0.6], [0.35, 2.35, -0.2, 0.25], [1.2, 1.95, 0.1, 0.1], [1.15, 1.25, 0.45, -0.1], [0.62, 0.72, 0.7, 0.05], [0.42, 0.2, 0.85, 0.05], [0.5, -0.32, 0.95, 0.1]], { lebar: 0.92, alun: 0.09 });
	return {
		...orbit, kamera: { target: [0.1, 1.2, 0], tinggi: 3.3, lebar: 4.3, arah: [0, 0.08], ayun: 0.22, fov: 24 }, redup: [0.4, 0.37, 0.52], pita,
		benda: [chat, B('koin', -1.75, 0.6, { y: 0.15, s: 0.72, ry: 0.5, rz: 0.15, diam: layang(2) }), B('grafik', 1.95, -0.7, { y: 1.45, s: 0.62, ry: -0.5, diam: layang(3) }), B('stok', -0.75, 0.2, { y: -0.12, s: 0.62, ry: 0.5, diam: layang(4) }), B('koin', 1.95, 0.6, { y: 0.55, s: 0.42, ry: -0.6, diam: layang(5) }), B('kopi', -2.1, -0.8, { y: 1.55, s: 0.6, rz: 0.12, diam: layang(1) })],
		tata(asp) { this.kamera.tinggi = asp > 1.35 ? 3.75 : 3.6; },
		/** @param {number} kuat @param {any} p */
		sapa(kuat, p) { p.sentak(chat, kuat); }
	};
}

/** Deret HP yang diputar dengan geseran. */
export function ponsel(opsi) {
	const isi = opsi.layar.map((n, i) => B('hp', 0, 0, { tex: `/landing/3d/${n}.webp`, i, dalam: 0.04 }));
	return {
		kamera: { target: [0, 1.02, 0], tinggi: 2.5, arah: [0, 0.07], ayun: 0.16, fov: 22 }, bayangan: TINTA, pekat: 0.34, masuk: false, benda: isi, aktif: -1, awal: opsi.awal, muat: isi.map((b) => b.tex),
		geser: (awal, dx, p) => jepit(awal - dx * (p.lebar < 700 ? 1.7 : 4), -0.4, isi.length - 0.6),
		lepas(p) { p.tgeser = jepit(Math.round(p.tgeser), 0, isi.length - 1); },
		ketuk(b, p) { p.tgeser = b.i; },
		/** @param {number} i @param {any} p */
		keLayar(i, p) { p.tgeser = i; },
		perbarui(dt, t, p) {
			const a = jepit(Math.round(p.geser), 0, isi.length - 1); if (a !== this.aktif) { this.aktif = a; opsi.lapor('ganti', a); }
			for (const b of isi) { const o = b.i - p.geser, q = Math.abs(o), e = Math.min(1, q); b.x = Math.sign(o) * (e * 1.18 + Math.max(0, q - 1) * 0.92); b.z = -e * 0.7 - Math.max(0, q - 1) * 0.28; b.ry = -Math.sign(o) * e * 0.55; b.y = (1 - e) * 0.06; }
			return false;
		}
	};
}

const kecil = (isi, tinggi, lebar, y = tinggi * 0.42) => () => ({ kamera: { target: [0, y, 0], tinggi, lebar, arah: [-0.3, 0.22], ayun: 0.4, fov: 24 }, bayangan: TINTA, benda: isi() });
export const harga1 = kecil(() => [B('gerobak', 0, 0)], 2.9, 3.5, 0.98);
export const harga2 = kecil(() => [B('toko', 0, -0.2, { s: 0.92 })], 3.2, 4.0, 1.18);
export const harga3 = kecil(() => [B('gedung', -0.1, -0.2), B('truk', 0.8, 1.2, { s: 0.5, ry: 0.2 })], 3.8, 4.1, 1.35);
export const aman1 = kecil(() => [B('gembok', 0, 0, { s: 1.15, y: 0.1, diam: layang(0, 0.04, 0.2) })], 2.4, 3, 0.8);
export const aman2 = kecil(() => [B('kunci', -0.3, 0, { s: 1.1, y: 0.1, rx: -0.12, diam: layang(1, 0.04, 0.12) }), B('kartu', 0.75, 0.55, { y: 0.25, s: 0.75, ry: -0.25, rz: -0.08, diam: layang(2, 0.05, 0.12) })], 2.4, 3, 0.76);
export const aman3 = kecil(() => [B('perisai', 0.4, 0, { s: 1.1, y: 0.1, diam: layang(2, 0.04, 0.2) }), B('jurnal', -0.7, 0.6, { s: 0.72, ry: 0.2 })], 2.4, 3, 0.76);

/** Penutup: seluruh keluarga benda melayang di sekitar lambang, dililit satu nota panjang. */
export function penutup() {
	const I = [['logo', 0, 0.45, -0.3, 0, 1.05], ['kopi', -1.6, 0.1, 0.6, 0.2, 0.9], ['koin', 1.35, 1.65, 0.7, -0.5, 0.62], ['hp', 1.9, 0.25, 0, -0.45, 0.95, '/landing/3d/hp-beranda.webp'], ['tas', -2.6, 0.9, -0.6, 0.45, 0.95], ['jam', 3.25, 0.9, -0.3, -0.45, 0.9], ['buku', -3.7, 0.25, 0.2, 0.5, 0.9], ['kalkulator', 4.2, 0.15, 0.4, -0.5, 0.85], ['stok', 5.5, 0.7, -0.6, -0.4, 0.9], ['kasir', -5.1, 0.5, -0.4, 0.45, 0.9], ['chat', -6.5, 0.6, 0, 0.5, 0.9], ['grafik', 6.8, 0.2, 0, -0.4, 0.9], ['donat', 0.95, 0.1, 1.2, 0.2, 0.6], ['koin', -4.3, 1.8, 0.3, 0.5, 0.5]];
	const pita = new Pita([[-8.5, 1.6, -1.4, 0.3], [-5.6, 1.9, -1.2, 0.2], [-3.2, 0.95, -1.4, 0.6], [-1.3, 1.9, -1.0, 0.1], [0.9, 1.3, -1.1, 0.7], [2.9, 1.9, -1.0, 0.15], [5.0, 1.2, -1.3, 0.5], [8.5, 1.9, -1.4, 0.2]], { lebar: 0.7, alun: 0.12 });
	return { kamera: { target: [0, 1.05, 0], tinggi: 2.9, arah: [0, 0.13], ayun: 0.2, fov: 24 }, redup: [0.42, 0.39, 0.54], pita, benda: I.map(([m, x, y, z, r, s, tex = null], i) => B(String(m), +x, +z, { y, ry: r, rz: ((i * 37) % 7 - 3) * 0.03, s, tex, dalam: 0.18, diam: layang(i * 1.3) })) };
}
