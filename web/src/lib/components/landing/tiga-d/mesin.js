// @ts-nocheck — kode numerik/WebGL, tipe tidak dirinci
/**
 * mesin.js — perender WebGL mini untuk landing page.
 *
 * Kenapa bukan three.js: yang dibutuhkan hanya benda berwarna, bayangan datar, dan layar bergambar. Mesin ini
 * hanya beberapa KB, dan dirancang untuk HP lemah:
 *  - Berjalan di Web Worker (lihat jembatan.js): halaman tetap mulus digulir walaupun GPU-nya lambat.
 *  - SATU konteks WebGL untuk semua adegan; hasilnya disalin ke <canvas> 2D di tiap bagian halaman, jadi benda
 *    ikut tergulir bersama halaman (tidak bergetar) dan memori GPU tetap kecil.
 *  - Hanya adegan yang terlihat yang digambar, dan hanya selama ada yang bergerak. Diam = nol pekerjaan.
 *  - Kecepatan diukur terus; kalau HP kewalahan, mutu diturunkan sendiri (resolusi → 30 fps → hanya saat disentuh).
 * Berkas ini tidak menyentuh DOM; semua masukan datang lewat pesan ke `terima()`.
 */
import { matriks, kali } from './jala.js';
import { MODEL } from './barang.js';
import * as ADEGAN from './adegan.js';

const VS = `attribute vec3 p;attribute vec4 n;attribute vec4 c;uniform mat4 M,V;varying vec3 vn,vw;varying vec4 vc;
void main(){vec4 w=M*vec4(p,1.);vw=w.xyz;vn=(M*vec4(n.xyz,0.)).xyz;vc=c;gl_Position=V*w;}`;
const FS = `precision mediump float;varying vec3 vn,vw;varying vec4 vc;uniform vec3 E,A;
void main(){vec3 n=normalize(vn),v=normalize(E-vw);if(dot(n,v)<0.)n=-n;
vec3 l=vec3(-.48,.77,.42);float d=smoothstep(.12,.86,dot(n,l)*.5+.5);
vec3 c=vc.rgb*mix(A,vec3(1.05),d);
c+=pow(max(dot(n,normalize(l+v)),0.),36.)*vc.a*.6;
c+=pow(1.-max(dot(n,v),0.),3.)*.16*(n.y*.5+.6);
gl_FragColor=vec4(c,1.);}`;
const VB = `attribute vec3 p;uniform mat4 M,V;void main(){gl_Position=V*(M*vec4(p,1.));}`;
const FB = `precision mediump float;uniform vec3 A;void main(){gl_FragColor=vec4(A,1.);}`;
const VT = `attribute vec3 p;attribute vec2 u;uniform mat4 M,V;varying vec2 t;void main(){t=u;gl_Position=V*(M*vec4(p,1.));}`;
const FT = `precision mediump float;varying vec2 t;uniform sampler2D T;void main(){gl_FragColor=texture2D(T,t);}`;

/** Arah cahaya (dipakai juga untuk bayangan) */
const L = [-0.48, 0.77, 0.42];

/** Tingkat mutu: 0 = hanya bergerak saat disentuh … 3 = penuh */
const MUTU = [
	{ dpr: 0.8, jeda: 32, diam: false, gulir: false },
	{ dpr: 1, jeda: 32, diam: false, gulir: false },
	{ dpr: 1.3, jeda: 15, diam: true, gulir: true },
	{ dpr: 1.8, jeda: 11, diam: true, gulir: true }
];

const jepit = (x, a, b) => Math.max(a, Math.min(b, x));

/** @type {any} */ let M = null; // mesin tunggal
let hening = false; // prefers-reduced-motion
let rapat = 1; // devicePixelRatio
/** @type {(pesan: any) => void} */ let kirim = () => {};
const minta = (/** @type {FrameRequestCallback} */ f) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(f) : /** @type {any} */ (setTimeout(() => f(performance.now()), 16)));

function tebakMutu({ hemat, ram, inti }) {
	if (hemat || ram <= 2 || inti <= 2) return 1;
	return ram <= 4 || inti <= 4 ? 2 : 3;
}

/** Program shader & status dasar GL (dipanggil lagi bila konteks GPU pulih) */
function isiGL(m) {
	const { gl } = m;
	const buatProgram = (v, f) => {
		const p = gl.createProgram();
		for (const [j, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
			const o = gl.createShader(/** @type {number} */ (j)); gl.shaderSource(o, /** @type {string} */ (s)); gl.compileShader(o); gl.attachShader(p, o);
		}
		['p', 'n', 'c'].forEach((a, i) => gl.bindAttribLocation(p, i, a));
		if (v === VT) gl.bindAttribLocation(p, 1, 'u');
		gl.linkProgram(p);
		/** @type {Record<string, any>} */ const u = {};
		for (const k of ['M', 'V', 'E', 'A', 'T']) u[k] = gl.getUniformLocation(p, k);
		return { p, u };
	};
	m.badan = buatProgram(VS, FS); m.bayang = buatProgram(VB, FB); m.gambar = buatProgram(VT, FT);
	gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	m.atlas = { ...m.atlas, t: unggahTekstur(gl, m.atlas.gambar) };
}

function buatMesin(info) {
	const kanvas = /** @type {any} */ (info.kanvas ?? new OffscreenCanvas(1, 1));
	const opsi = { alpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'low-power' };
	const gl = /** @type {WebGLRenderingContext} */ (kanvas.getContext('webgl2', opsi) || kanvas.getContext('webgl', opsi));
	if (!gl) return null;
	const m = {
		gl, kanvas, /** @type {any} */ badan: null, /** @type {any} */ bayang: null, /** @type {any} */ gambar: null,
		/** @type {Map<string, any>} */ model: new Map(), /** @type {Map<string, any>} */ tekstur: new Map(),
		mutu: tebakMutu(info), lambat: 0, hitung: 0, akhir: 0, minta: 0,
		/** @type {Set<Panggung>} */ aktif: new Set(), kursor: null, vGulir: 0, miring: [0, 0], atlas: info.atlas, hilang: false
	};
	isiGL(m);
	// Android sering mematikan GPU saat aplikasi di latar; gambar terakhir tetap tampil, lalu dibangun ulang
	kanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); m.hilang = true; });
	kanvas.addEventListener('webglcontextrestored', () => { m.hilang = false; m.model.clear(); m.tekstur.clear(); isiGL(m); bangunkan(); });
	return m;
}

function ambilModel(nama) {
	let r = M.model.get(nama);
	if (r) return r;
	const { gl } = M, d = MODEL[nama]().kemas();
	const v = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, d.titik, gl.STATIC_DRAW);
	const i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.indeks, gl.STATIC_DRAW);
	const label = d.label.map((l) => {
		const uv = l.nama === 'layar' ? [0, 1, 1, 0] : M.atlas.petak[l.nama], b = gl.createBuffer(), t = l.titik;
		gl.bindBuffer(gl.ARRAY_BUFFER, b);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
			t[0], t[1], t[2], uv[0], uv[1], t[3], t[4], t[5], uv[2], uv[1], t[6], t[7], t[8], uv[0], uv[3], t[9], t[10], t[11], uv[2], uv[3]]), gl.STATIC_DRAW);
		return { b, layar: l.nama === 'layar' };
	});
	r = { v, i, n: d.indeks.length, tengah: d.tengah, jari: d.jari, label };
	M.model.set(nama, r);
	return r;
}

/** Sumber berupa ImageBitmap (alfa sudah dikalikan, baris atas lebih dulu) */
function unggahTekstur(gl, sumber) {
	const w = sumber.width, h = sumber.height, t = gl.createTexture(), pot = !(w & (w - 1)) && !(h & (h - 1)), mip = pot || typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
	gl.bindTexture(gl.TEXTURE_2D, t);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sumber);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
	if (mip) gl.generateMipmap(gl.TEXTURE_2D);
	return t;
}

function ambilTekstur(url) {
	let r = M.tekstur.get(url);
	if (r) return r.t;
	r = { t: null }; M.tekstur.set(url, r);
	fetch(url).then((x) => x.blob()).then((x) => createImageBitmap(x)).then((g) => {
		r.t = unggahTekstur(M.gl, g); g.close(); for (const p of M.aktif) p.bangun();
	}).catch(() => {});
	return null;
}

export function bangunkan() { for (const p of M.aktif) p.bangun(); }

function putaran(t) {
	M.minta = 0;
	const q = MUTU[M.mutu], dt = t - M.akhir;
	if (dt < q.jeda - 3) { M.minta = minta(putaran); return; }
	M.akhir = t;
	// pengatur mutu: hanya menilai bingkai yang berurutan
	if (dt < 400) {
		M.hitung++;
		if (M.hitung > 12) {
			M.lambat = M.lambat * 0.92 + (dt > (q.jeda > 20 ? 52 : 27) ? 0.08 : 0);
			if (M.lambat > 0.6 && M.mutu > 0) { M.mutu--; M.lambat = 0; M.hitung = 0; for (const p of M.aktif) p.ukur(); }
		}
	}
	const d = jepit(dt / 1000, 0.001, 0.05);
	M.vGulir *= Math.exp(-d * 5); if (Math.abs(M.vGulir) < 0.004) M.vGulir = 0;
	let lagi = false;
	for (const p of M.aktif) if (p.sadar) { if (p.langkah(d, t / 1000)) lagi = true; else p.sadar = false; p.gambar(); }
	if (lagi) M.minta = minta(putaran);
}

/** Satu benda di adegan, dengan pegas untuk lompat, putar, miring, dan pipih. */
export function benda(model, x = 0, z = 0, o = {}) {
	return {
		model, x, z, y: 0, ry: 0, rx: 0, rz: 0, s: 1, sy: 1, lantai: 0, bayang: true, reaktif: true, induk: null, tex: null, nama: model, diam: null,
		lompat: 0, vl: 0, yaw: 0, tyaw: 0, vy: 0, tx: 0, vx: 0, tz: 0, vz: 0, pipih: 0, vp: 0, ada: 1, va: 0, tada: 1, tunda: 0, angkat: 0,
		m: new Float32Array(16), px: 0, py: 0, pr: 0, pd: 0, ...o
	};
}

export class Panggung {
	/** @param {number} id @param {any} kanvas @param {any} adegan @param {{ w: number, h: number, tampak: boolean }} o */
	constructor(id, kanvas, adegan, o) {
		this.id = id; this.kanvas = kanvas; this.adegan = adegan; this.ctx = kanvas.getContext('2d');
		this.lebar = o.w; this.tinggi = o.h; this.kiri = 0; this.atas = 0;
		this.sadar = false; this.V = new Float32Array(16); this.cam = [0, 0]; this.geser = this.tgeser = adegan.awal ?? 0; this.ditahan = false;
		this.ukur();
		if (!o.tampak && !hening && adegan.masuk !== false) for (const b of adegan.benda) if (!b.induk) { b.ada = 0; b.tada = 0; }
		for (const u of adegan.muat ?? []) ambilTekstur(u);
	}

	masuk() {
		if (this.sudahMasuk) return; this.sudahMasuk = true;
		let k = 0;
		for (const b of this.adegan.benda) if (!b.induk && b.tada === 0 && !b.sembunyi) { b.tada = 1; b.tunda = hening ? 0 : 0.045 * k++; }
		this.bangun();
	}

	ketuk(x, y) {
		const b = this.cari(x, y);
		if (b) { this.sentak(b); this.adegan.ketuk?.(b, this); }
	}

	/** Benda terdekat di bawah titik (px relatif kanvas). */
	cari(x, y) {
		let pilih = null, jarak = 1e9;
		for (const b of this.adegan.benda) {
			if (!b.reaktif || b.ada < 0.5) continue;
			const d = Math.hypot(b.px - x, b.py - y);
			if (d < Math.max(24, b.pr * 0.95)) { const nilai = d / Math.max(20, b.pr) + b.pd * 0.12; if (nilai < jarak) { jarak = nilai; pilih = b; } }
		}
		return pilih;
	}

	/** Benda melompat dan berputar; tetangganya ikut terguncang. */
	sentak(b, kuat = 1) {
		if (hening) return this.bangun();
		b.vl = 4.4 * kuat; b.lompat = Math.max(b.lompat, 0.001); b.tyaw += Math.PI * 2 * (kuat >= 1 ? 1 : 0); b.vp = -3;
		if (this.adegan.riak !== false) for (const o of this.adegan.benda) {
			if (o === b || !o.reaktif || o.induk) continue;
			const d = Math.hypot(o.x - b.x, o.z - b.z);
			if (d < 4.5) { o.riak = d * 0.07; o.kriak = 1.9 * Math.exp(-d * 0.45) * kuat; }
		}
		this.bangun();
	}

	bangun() { this.sadar = true; if (!M.minta && !M.hilang && M.aktif.size) M.minta = minta(putaran); }

	ukur() {
		const w = this.lebar, h = this.tinggi; if (!w || !h) return;
		const dpr = Math.min(rapat, MUTU[M.mutu].dpr);
		this.w = Math.round(w * dpr); this.h = Math.round(h * dpr);
		if (this.kanvas.width !== this.w || this.kanvas.height !== this.h) { this.kanvas.width = this.w; this.kanvas.height = this.h; }
		this.adegan.tata?.(w / h, this);
		this.sadar = true;
	}

	/** Maju satu langkah. @returns {boolean} masih ada yang bergerak */
	langkah(dt, t) {
		const q = MUTU[M.mutu], a = this.adegan, k = M.kursor;
		let hidup = 0, kx = 0, ky = 0;
		if (k && !hening) { kx = k[0] - this.kiri; ky = k[1] - this.atas; }
		const didalam = k && !hening && kx > -80 && ky > -80 && kx < this.lebar + 80 && ky < this.tinggi + 80;
		// kamera ikut kursor atau kemiringan HP
		const tc = hening ? [0, 0] : k ? [jepit(kx / this.lebar - 0.5, -0.8, 0.8), jepit(ky / this.tinggi - 0.5, -0.8, 0.8)] : [M.miring[0] * 0.7, M.miring[1] * 0.5];
		const f = 1 - Math.exp(-dt * 5);
		for (let i = 0; i < 2; i++) { const d = tc[i] - this.cam[i]; this.cam[i] += d * f; hidup += Math.abs(d) > 0.004 ? 1 : 0; }
		{ const d = this.tgeser - this.geser; this.geser += hening ? d : d * (1 - Math.exp(-dt * (this.ditahan ? 18 : 7))); hidup += Math.abs(d) > 0.002 ? 1 : 0; }
		if (a.perbarui?.(dt, t, this, q.diam && !hening)) hidup++;
		const n = dt > 0.026 ? 2 : 1, h = dt / n;
		for (const b of a.benda) {
			if (b.tunda > 0) { b.tunda -= dt; hidup++; continue; }
			if (b.kriak) { b.riak -= dt; hidup++; if (b.riak <= 0) { b.vl += b.kriak; b.lompat = Math.max(b.lompat, 0.001); b.vx += (Math.random() - 0.5) * b.kriak * 2; b.vz += (Math.random() - 0.5) * b.kriak * 2; b.kriak = 0; } }
			let dekat = 0, sx = 0, sz = 0;
			if (b.reaktif && didalam && b.pr) {
				const dx = kx - b.px, dy = ky - b.py, R = b.pr * 1.5 + 30;
				dekat = Math.exp(-(dx * dx + dy * dy) / (R * R));
				sx = jepit(dy / R, -1, 1) * dekat * 0.38; sz = -jepit(dx / R, -1, 1) * dekat * 0.38;
			}
			sx += M.vGulir * (b.goyang ?? 0.22) * (b.reaktif ? 1 : 0);
			if (hening) { b.ada = b.tada; b.yaw = b.tyaw; continue; }
			for (let i = 0; i < n; i++) {
				if (b.lompat > 0 || b.vl > 0) {
					b.vl -= 15 * h; b.lompat += b.vl * h;
					if (b.lompat <= 0) { b.lompat = 0; b.vp += Math.min(5, -b.vl * 0.9); b.vl = b.vl < -1.4 ? -b.vl * 0.32 : 0; }
				}
				b.vy += ((b.tyaw - b.yaw) * 42 - b.vy * 9) * h; b.yaw += b.vy * h;
				b.vx += ((sx - b.tx) * 130 - b.vx * 10) * h; b.tx += b.vx * h;
				b.vz += ((sz - b.tz) * 130 - b.vz * 10) * h; b.tz += b.vz * h;
				b.vp += (-b.pipih * 260 - b.vp * 13) * h; b.pipih = jepit(b.pipih + b.vp * h, -0.3, 0.3);
				b.va += ((b.tada - b.ada) * 170 - b.va * 15) * h; b.ada += b.va * h;
				b.angkat += (dekat * 0.16 - b.angkat) * Math.min(1, h * 12);
			}
			if (b.yaw === b.tyaw || Math.abs(b.tyaw - b.yaw) + Math.abs(b.vy) < 0.004) { b.yaw %= Math.PI * 2; b.tyaw = b.yaw = Math.abs(b.yaw) < 0.01 || Math.abs(Math.abs(b.yaw) - Math.PI * 2) < 0.01 ? 0 : b.yaw; b.vy = 0; }
			if (b.lompat || Math.abs(b.vy) + Math.abs(b.vx) + Math.abs(b.vz) + Math.abs(b.vp) + Math.abs(b.va) > 0.012 || Math.abs(sx - b.tx) + Math.abs(sz - b.tz) + Math.abs(b.tada - b.ada) > 0.004) hidup++;
			if (b.diam && q.diam) { b.diam(b, t); hidup++; }
		}
		if (M.vGulir) hidup++;
		return hidup > 0;
	}

	gambar() {
		if (!this.w || M.hilang) return;
		const { gl, kanvas } = M, a = this.adegan, K = a.kamera, w = this.w, h = this.h;
		if (kanvas.width < w || kanvas.height < h) { kanvas.width = Math.max(kanvas.width, w); kanvas.height = Math.max(kanvas.height, h); }
		// kamera
		const asp = w / h, p = K.arah ?? [0, 0], ya = p[0] + this.cam[0] * (K.ayun ?? 0.35), pi = p[1] + this.cam[1] * (K.ayun ?? 0.35) * 0.45;
		const tg = K.target, tf = Math.tan((K.fov ?? 28) * Math.PI / 360);
		const jarak = K.orto ? 20 : Math.max(K.tinggi / 2 / tf, (K.lebar ?? 0) / 2 / (tf * asp));
		const cp = Math.cos(pi), ax = [Math.cos(ya), 0, -Math.sin(ya)], az = [Math.sin(ya) * cp, Math.sin(pi), Math.cos(ya) * cp];
		const ay = [az[1] * ax[2] - az[2] * ax[1], az[2] * ax[0] - az[0] * ax[2], az[0] * ax[1] - az[1] * ax[0]];
		const gx = tg[0] + (a.pan ? this.geser : 0), E = [gx + az[0] * jarak, tg[1] + az[1] * jarak, tg[2] + az[2] * jarak];
		const Vw = new Float32Array([ax[0], ay[0], az[0], 0, ax[1], ay[1], az[1], 0, ax[2], ay[2], az[2], 0,
			-(ax[0] * E[0] + ax[1] * E[1] + ax[2] * E[2]), -(ay[0] * E[0] + ay[1] * E[1] + ay[2] * E[2]), -(az[0] * E[0] + az[1] * E[1] + az[2] * E[2]), 1]);
		const nr = K.orto ? 1 : Math.max(0.5, jarak - 12), fr = K.orto ? 60 : jarak + 24, P = new Float32Array(16);
		if (K.orto) { P[0] = 2 / K.lebar; P[5] = 2 / K.tinggi; P[10] = -2 / (fr - nr); P[14] = -(fr + nr) / (fr - nr); P[15] = 1; }
		else { P[0] = 1 / (tf * asp); P[5] = 1 / tf; P[10] = -(fr + nr) / (fr - nr); P[11] = -1; P[14] = (-2 * fr * nr) / (fr - nr); }
		const V = kali(P, Vw, this.V);
		// matriks benda + posisi layar
		const tampak = [];
		for (const b of a.benda) {
			const s = b.s * Math.max(0, b.ada), g = ambilModel(b.model), sq = 1 - b.pipih * 0.5;
			const sk = b.skala, lok = matriks(b.x, b.y + b.lompat + b.angkat + (1 - Math.min(1, b.ada)) * 1.2, b.z, b.rx + b.tx, b.ry + b.yaw, b.rz + b.tz, s * sq * (sk ? sk[0] : 1), s * b.sy * (1 + b.pipih), s * sq * (sk ? sk[1] : 1));
			if (b.induk) kali(b.induk.m, lok, b.m); else b.m.set(lok);
			const m = b.m, cx = m[4] * g.tengah + m[12], cy = m[5] * g.tengah + m[13], cz = m[6] * g.tengah + m[14];
			const W = V[3] * cx + V[7] * cy + V[11] * cz + V[15], X = (V[0] * cx + V[4] * cy + V[8] * cz + V[12]) / W, Y = (V[1] * cx + V[5] * cy + V[9] * cz + V[13]) / W;
			const rn = (g.jari * s * (b.induk ? b.induk.s : 1) * P[5]) / W;
			b.px = (X * 0.5 + 0.5) * this.lebar; b.py = (0.5 - Y * 0.5) * this.tinggi; b.pr = rn * 0.5 * this.tinggi; b.pd = W;
			if (s > 0.01 && (sk || Math.abs(X) < 1 + (rn * 1.6) / asp && Math.abs(Y) < 1 + rn * 1.6)) tampak.push([b, g]);
		}
		// gambar
		gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
		const ikat = (g) => { gl.bindBuffer(gl.ARRAY_BUFFER, g.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.i); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); };
		gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
		gl.useProgram(M.badan.p); gl.uniformMatrix4fv(M.badan.u.V, false, V); gl.uniform3fv(M.badan.u.E, E); gl.uniform3fv(M.badan.u.A, a.redup ?? [0.62, 0.52, 0.84]);
		for (const [b, g] of tampak) {
			ikat(g); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
			gl.uniformMatrix4fv(M.badan.u.M, false, b.m); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
		}
		// bayangan datar di lantai: satu warna pekat, jadi tidak pernah menumpuk gelap
		if (a.bayangan) {
			gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
			gl.useProgram(M.bayang.p); gl.uniformMatrix4fv(M.bayang.u.V, false, V); gl.uniform3fv(M.bayang.u.A, a.bayangan);
			const S = new Float32Array(16);
			for (const [b, g] of tampak) {
				if (!b.bayang) continue;
				const kx = L[0] / L[1], kz = L[2] / L[1], f = b.lantai + 0.004;
				S.fill(0); S[0] = 1; S[4] = -kx; S[6] = -kz; S[10] = 1; S[12] = kx * f; S[13] = f; S[14] = kz * f; S[15] = 1;
				ikat(g); gl.uniformMatrix4fv(M.bayang.u.M, false, kali(S, b.m)); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
			}
		}
		// gambar tempel: teks & layar
		gl.enable(gl.BLEND); gl.enableVertexAttribArray(1); gl.disableVertexAttribArray(2);
		gl.useProgram(M.gambar.p); gl.uniformMatrix4fv(M.gambar.u.V, false, V); gl.uniform1i(M.gambar.u.T, 0);
		for (const [b, g] of tampak) for (const l of g.label) {
			const tx = l.layar ? (b.tex ? ambilTekstur(b.tex) : null) : M.atlas.t; if (!tx) continue;
			gl.bindTexture(gl.TEXTURE_2D, tx); gl.bindBuffer(gl.ARRAY_BUFFER, l.b);
			gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
			gl.uniformMatrix4fv(M.gambar.u.M, false, b.m); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		}
		this.ctx.clearRect(0, 0, w, h);
		this.ctx.drawImage(kanvas, 0, kanvas.height - h, w, h, 0, 0, w, h);
		if (!this.tampil) { this.tampil = true; kirim({ j: 'siap', id: this.id }); }
	}
}

/** @type {Map<number, Panggung>} */ const semua = new Map();

/** Satu-satunya pintu masuk: pesan dari jembatan.js. @param {any} d @param {(pesan: any) => void} [balas] */
export function terima(d, balas) {
	if (d.j === 'mulai') {
		kirim = balas ?? kirim; hening = d.hening; rapat = d.rapat;
		try { M = buatMesin(d); } catch { M = null; }
		return kirim({ j: M ? 'ok' : 'gagal' });
	}
	if (d.j === 'kursor') { // posisi kursor + letak adegan di layar
		M.kursor = d.k; for (const [id, x, y] of d.r) { const p = semua.get(id); if (p) { p.kiri = x; p.atas = y; } }
		return bangunkan();
	}
	if (d.j === 'gulir') { if (MUTU[M.mutu].gulir) { M.vGulir = jepit(M.vGulir + d.dy * 0.02, -1, 1); bangunkan(); } return; }
	if (d.j === 'miring') { if (M.mutu > 1) { M.miring = d.m; bangunkan(); } return; }
	if (d.j === 'tambah') {
		const lapor = (/** @type {string} */ nama, /** @type {any} */ nilai) => kirim({ j: 'kabar', id: d.id, nama, nilai });
		semua.set(d.id, new Panggung(d.id, d.kanvas, /** @type {any} */ (ADEGAN)[d.adegan]({ ...d.opsi, lapor }), d)); return;
	}
	const p = semua.get(d.id); if (!p) return;
	switch (d.j) {
		case 'ukur': p.lebar = d.w; p.tinggi = d.h; p.ukur(); break;
		case 'tampak': if (d.ya) M.aktif.add(p); else M.aktif.delete(p); if (d.masuk) p.masuk(); break;
		case 'ketuk': p.ketuk(d.x, d.y); break;
		case 'tahan': p.ditahan = true; p.awalGeser = p.tgeser; break;
		case 'geser': p.tgeser = p.adegan.geser(p.awalGeser, d.dx, p); break;
		case 'lepas': p.ditahan = false; if (d.jauh) p.adegan.lepas?.(p); break;
		case 'setel': Object.assign(p.adegan, d.isi); break;
		case 'panggil': p.adegan[d.nama](d.nilai, p); break;
		case 'buang': M.aktif.delete(p); semua.delete(d.id); return;
	}
	p.bangun();
}
