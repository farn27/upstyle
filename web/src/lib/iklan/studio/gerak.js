/**
 * Mesin gerak iklan: menyusun adegan bergerak dari potongan produk, bukan sekadar foto yang bergeser.
 * Semua waktu dihitung dari ketukan musik, dan bingkai yang geraknya cepat digambar beberapa kali supaya punya blur gerakan seperti kamera.
 */
import { buram, kanvas, pena, siluet } from './lapisan.js';
import { tinta } from './kanvas.js';
/** @typedef {CanvasRenderingContext2D} C */
/** @typedef {{ nama: string, berat: number, besar: boolean, miring?: boolean, renggang?: number }} Huruf */
/** @typedef {'berani' | 'elegan' | 'ceria'} Gaya */
/** @typedef {{ kait: string, nama: string, isi: string, sub: string, ajak: string, tutup: string, harga: string, coret: string, promo: string, tombol: string, merek: string }} Naskah */
/** @typedef {{ gaya: Gaya, produk: import('./lapisan.js').Produk, foto: import('./lapisan.js').Kedalaman[], warna: import('./warna.js').Warna, teks: Naskah, klip?: import('./klip.js').Klip | null }} Bahan */
/** @typedef {{ W: number, H: number, b: number, h: Huruf, r: Huruf, v: Bahan, P: import('./lapisan.js').Produk, w: import('./warna.js').Warna, t: Naskah }} S */
/** @typedef {{ n: string, ketuk: number, alih?: string, cepat?: (d: number, s: S) => boolean, gambar: (c: C, d: number, s: S, L: number) => void }} Adegan */

export const FPS = 30;
export const GAYA = /** @type {Record<Gaya, { nama: string, ket: string, bingkai: number, judul: Huruf, isi: Huruf }>} */ ({
	berani: { nama: 'Berani', ket: 'Cepat, huruf besar, warna kuat', bingkai: 14, judul: { nama: 'Anton', berat: 400, besar: true }, isi: { nama: 'Manrope', berat: 700, besar: false } },
	elegan: { nama: 'Elegan', ket: 'Tenang, cahaya bergerak, huruf klasik', bingkai: 20, judul: { nama: 'Instrument Serif', berat: 400, besar: false, renggang: -0.02 }, isi: { nama: 'Manrope', berat: 500, besar: false } },
	ceria: { nama: 'Ceria', ket: 'Memantul, bulat, warna segar', bingkai: 15, judul: { nama: 'Unbounded', berat: 800, besar: false, renggang: -0.045 }, isi: { nama: 'Manrope', berat: 700, besar: false } }
});
// ---------- waktu ----------
const jepit = (/** @type {number} */ v) => Math.max(0, Math.min(1, v)), antara = (/** @type {number} */ d, /** @type {number} */ a, /** @type {number} */ l) => jepit((d - a) / l), campur = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ q) => a + (b - a) * q;
const deras = (/** @type {number} */ q) => (q >= 1 ? 1 : 1 - 2 ** (-10 * q)), masukD = (/** @type {number} */ q) => (q <= 0 ? 0 : 2 ** (10 * q - 10)), duaD = (/** @type {number} */ q) => (q < 0.5 ? masukD(q * 2) / 2 : 0.5 + deras(q * 2 - 1) / 2), lembut = (/** @type {number} */ q) => (q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2), reda = (/** @type {number} */ q) => 1 - (1 - q) ** 3;
/** Pegas teredam: 0 ke 1 dengan sedikit lewat. @param {number} d detik @param {number} [f] @param {number} [r] */
const pegas = (d, f = 2.6, r = 6.5) => (d <= 0 ? 0 : 1 - Math.exp(-r * d) * Math.cos(2 * Math.PI * f * d));
// ---------- huruf ----------
const fon = (/** @type {Huruf} */ h, /** @type {number} */ px) => `${h.miring ? 'italic ' : ''}${h.berat} ${px}px "${h.nama}", sans-serif`;
const pasang = (/** @type {C} */ c, /** @type {Huruf} */ h, /** @type {number} */ px) => { c.font = fon(h, px); if ('letterSpacing' in c) c.letterSpacing = `${(h.renggang || 0) * px}px`; };
/** @typedef {{ px: number, kap: number, jarak: number, baris: { kata: { t: string, x: number, w: number }[], w: number }[], w: number, h: number }} Blok */
/** @type {Map<string, Blok>} */ const ingat = new Map();
/** Ukuran yang diambil sebelum hurufnya termuat tidak boleh dipakai lagi. */
export const lupakanUkuran = () => ingat.clear();
/** Pecah baris yang paling besar hurufnya untuk kotak yang tersedia. @param {C} c @param {string} teks @param {Huruf} h @param {number} W @param {number} H @param {number} maks @param {number} [barisMaks] @returns {Blok} */
export function tata(c, teks, h, W, H, maks, barisMaks = 4) {
	const isi = (h.besar ? teks.toLocaleUpperCase('id') : teks).trim(), kunci = [isi, h.nama, h.berat, h.miring, W | 0, H | 0, maks | 0, barisMaks].join('|'), ada = ingat.get(kunci); if (ada) return ada; if (ingat.size > 400) ingat.clear();
	c.save(); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; pasang(c, h, 100); const kata = isi.split(/\s+/).filter(Boolean), l = kata.map((k) => c.measureText(k).width), sp = c.measureText('n n').width - c.measureText('nn').width, kap = c.measureText('H').actualBoundingBoxAscent / 100, turun = h.besar ? 0.02 : 0.22, jarak = kap + (h.besar ? 0.13 : 0.36);
	let baik = { px: 0, potong: /** @type {number[]} */ ([]) };
	for (let n = 1; n <= Math.min(barisMaks, Math.max(1, kata.length)); n++) {
		// Lebar baris terpanjang dibuat sekecil mungkin supaya barisnya seimbang
		const m = kata.length, biaya = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity)), dari = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0)); biaya[0][0] = 0;
		for (let k = 1; k <= n; k++) for (let i = 1; i <= m; i++) { let w = -sp; for (let j = i; j >= 1; j--) { w += l[j - 1] + sp; const b = Math.max(biaya[k - 1][j - 1], w); if (b < biaya[k][i]) { biaya[k][i] = b; dari[k][i] = j - 1; } } }
		const px = Math.min(maks, (W / biaya[n][m]) * 100, H / (kap + turun + (n - 1) * jarak)); if (px > baik.px * 1.02) { /** @type {number[]} */ const p = [m]; let i = m; for (let k = n; k > 0; k--) { i = dari[k][i]; p.unshift(i); } baik = { px, potong: p }; }
	}
	const s = baik.px / 100, baris = baik.potong.slice(0, -1).map((a, i) => { let x = 0; const k = kata.slice(a, baik.potong[i + 1]).map((t, j) => { const o = { t, x, w: l[a + j] * s }; x += o.w + sp * s; return o; }); return { kata: k, w: x - sp * s }; });
	c.restore(); const o = { px: baik.px, kap: kap * baik.px, jarak: jarak * baik.px, baris, w: Math.max(0, ...baris.map((b) => b.w)), h: (kap + (baris.length - 1) * jarak) * baik.px }; ingat.set(kunci, o); return o;
}
/**
 * Kata naik satu per satu dari balik garis, lalu keluar ke atas. `y` adalah puncak huruf besar baris pertama.
 * @param {C} c @param {Blok} b @param {Huruf} h @param {number} x @param {number} y @param {number} d @param {{ rata?: 'kiri' | 'tengah', jeda?: number, lama?: number, keluar?: number, warna: string, miring?: number, pantul?: boolean }} o
 */
function kata(c, b, h, x, y, d, o) {
	c.save(); pasang(c, h, b.px); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = o.warna; let n = 0; const jeda = o.jeda ?? 0.07, lama = o.lama ?? 0.6;
	b.baris.forEach((br, i) => {
		const dasar = y + b.kap + i * b.jarak, kiri = o.rata === 'tengah' ? x - br.w / 2 : x, atas = dasar - b.kap - b.px * 0.09, bawah = dasar + (h.besar ? b.px * 0.07 : b.px * 0.27);
		for (const k of br.kata) {
			const q = o.pantul ? pegas(d - n * jeda, 2.1, 8) : deras(antara(d, n * jeda, lama)), z = o.keluar === undefined ? 0 : masukD(antara(d, o.keluar + n * jeda * 0.35, 0.32)); n++; if (q <= 0.002 || z >= 1) continue;
			c.save(); if (!o.pantul || z > 0) { c.beginPath(); c.rect(kiri + k.x - b.px * 0.4, atas, k.w + b.px * 0.8, bawah - atas); c.clip(); }
			const t = bawah - atas; c.translate(kiri + k.x, dasar + (o.pantul ? (1 - q) * b.px * 0.9 : (1 - q) * t) - z * t); if (o.pantul) c.globalAlpha *= jepit((d - (n - 1) * jeda) * 12); if (!o.pantul) c.rotate(((1 - q) * (o.miring ?? 5) * Math.PI) / 180); c.fillText(k.t, 0, 0); c.restore();
		}
	}); c.restore();
}
/** Satu kata dipulur mengisi kotak, seperti poster. @param {C} c @param {string} t @param {Huruf} h @param {number} x @param {number} y pusat @param {number} W @param {number} H @param {string} warna @param {number} [maksUlur] */
function penuh(c, t, h, x, y, W, H, warna, maksUlur = 3.2) { const b = tata(c, t, h, W, 9999, 9999, 1), u = Math.min(maksUlur, H / b.kap); c.save(); pasang(c, h, b.px); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = warna; c.translate(x, y + (b.kap * u) / 2); c.scale(1, u); c.fillText(h.besar ? t.toLocaleUpperCase('id') : t, ((h.renggang || 0) * b.px) / 2, 0); c.restore(); return b.kap * u; }
// ---------- latar dan produk ----------
/** Latar studio satu warna dengan cahaya dari atas dan lantai yang lembut. @param {C} c @param {S} s @param {string} warna @param {number} [lantai] 0..1 @param {number} [cx] */
function studio(c, { W, H }, warna, lantai = 0, cx = 0.5) {
	c.fillStyle = warna; c.fillRect(0, 0, W, H); const g = c.createRadialGradient(W * cx, H * 0.4, 0, W * cx, H * 0.4, H * 0.75); g.addColorStop(0, 'rgba(255,255,255,.26)'); g.addColorStop(0.45, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
	if (lantai) { const f = c.createLinearGradient(0, H * lantai - H * 0.05, 0, H); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.16, 'rgba(0,0,0,.13)'); f.addColorStop(1, 'rgba(0,0,0,.02)'); c.fillStyle = f; c.fillRect(0, H * lantai - H * 0.05, W, H); }
}
const muat = (/** @type {S['P']} */ P, /** @type {number} */ W, /** @type {number} */ H) => Math.min(H, W / P.rasio);
/**
 * Produk berdiri di titik (x, y) = tengah alasnya. @param {C} c @param {S['P']} P @param {number} x @param {number} y @param {number} t tinggi
 * @param {{ putar?: number, sx?: number, sy?: number, tapak?: number, jatuh?: number, sinar?: number, pudar?: number }} [o] tapak = pekat bayangan di lantai, jatuh = pekat bayangan di belakang
 */
function produk(c, P, x, y, t, o = {}) {
	const w = t * P.rasio, sx = o.sx ?? 1, sy = o.sy ?? 1; c.save(); if (o.pudar !== undefined) c.globalAlpha *= o.pudar;
	if (o.tapak && !P.nempel && !P.kartu) { c.save(); c.globalAlpha *= o.tapak; c.translate(x, y); c.drawImage(P.bayang, -w * 0.78 * sx, -t * 0.13, w * 1.56 * sx, t * 0.22); c.globalAlpha *= 0.8; c.drawImage(P.bayang, -w * 0.6 * sx, -t * 0.05, w * 1.2 * sx, t * 0.085); c.restore(); }
	c.translate(x, y); if (o.putar) { c.translate(0, -t / 2); c.rotate((o.putar * Math.PI) / 180); c.translate(0, t / 2); } c.scale(sx, sy);
	if (o.jatuh || P.kartu) { c.save(); c.globalAlpha *= o.jatuh || 0.35; c.drawImage(P.bayang, -w * 0.7 + w * 0.05, -t * 1.2 + t * 0.055, w * 1.4, t * 1.4); c.restore(); }
	c.drawImage(P.g, -w / 2, -t, w, t);
	if (o.sinar !== undefined && o.sinar > 0 && o.sinar < 1) { const k = kilau(P, o.sinar); c.globalCompositeOperation = 'lighter'; c.drawImage(k, -w / 2, -t, w, t); }
	c.restore();
}
/** @type {HTMLCanvasElement | null} */ let _kilau = null;
/** Sapuan cahaya yang hanya mengenai produknya. @param {S['P']} P @param {number} q */
function kilau(P, q) { const w = Math.round(P.w / 2), h = Math.round(P.h / 2); if (!_kilau || _kilau.width !== w || _kilau.height !== h) _kilau = kanvas(w, h); const x = pena(_kilau); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); x.drawImage(P.g, 0, 0, w, h); x.globalCompositeOperation = 'source-in'; const p = campur(-0.5, 1.5, q) * (w + h * 0.35), g = x.createLinearGradient(p - w * 0.2, 0, p + w * 0.2, h * 0.28); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,250,235,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); return _kilau; }
/** Foto memenuhi bingkai dengan kedalaman: produk dan latarnya bergerak dengan laju berbeda. @param {C} c @param {import('./lapisan.js').Kedalaman} f @param {S} s @param {number} z perbesaran @param {number} gx -1..1 @param {number} [py] letak produk di bingkai */
function dalam(c, f, { W, H }, z, gx, py = 0.42) {
	const a = f.foto, k = Math.max(W / a.width, H / a.height) * 1.06 * z, w = a.width * k, h = a.height * k, x = Math.max(W - w, Math.min(0, W / 2 - f.pusat.x * w)), y = Math.max(H - h, Math.min(0, H * py - f.pusat.y * h)), ruang = Math.min(-x, w - W + x, W * 0.04), g = gx * Math.max(ruang, W * 0.012);
	c.drawImage(f.latar || a, x + g * (f.latar ? 1 : 0.6), y, w, h); if (!f.depan) return;
	const z2 = 1 + (z - 1) * 0.75, w2 = w * z2, h2 = h * z2; c.drawImage(f.depan, x - (w2 - w) * f.pusat.x - g * 0.9, y - (h2 - h) * f.pusat.y, w2, h2);
}
const teduh = (/** @type {C} */ c, /** @type {S} */ { W, H }, /** @type {string} */ warna, /** @type {number} */ dari, /** @type {number} */ q = 1) => { const g = c.createLinearGradient(0, H * dari, 0, H); g.addColorStop(0, warna + '00'); g.addColorStop(0.55, warna + 'd0'); g.addColorStop(1, warna); c.save(); c.globalAlpha *= q; c.fillStyle = g; c.fillRect(0, H * dari, W, H * (1 - dari)); c.restore(); };
/** @param {C} c @param {S} s @param {string} t @param {number} x pusat @param {number} y pusat @param {number} d @param {{ latar: string, tinta: string, bulat?: number, px?: number, tekan?: number }} o */
function tombol(c, s, t, x, y, d, o) {
	const px = o.px ?? 44, q = s.v.gaya === 'elegan' ? deras(antara(d, 0, 0.9)) : pegas(d, 1.9, 8), tk = o.tekan === undefined ? 0 : Math.sin(Math.PI * antara(d, o.tekan, 0.26)); if (d <= 0) return; pasang(c, s.r, px); const w = c.measureText(t).width + px * 2.3, h = px * 2.35, r = o.bulat ?? h / 2;
	c.save(); c.translate(x, y); if (o.tekan !== undefined) { const g = antara(d, o.tekan + 0.1, 0.7); if (g > 0 && g < 1) { c.save(); c.globalAlpha = (1 - g) * 0.7; c.strokeStyle = o.latar; c.lineWidth = 6 * (1 - g) + 1; const e = reda(g) * 46; c.beginPath(); c.roundRect(-w / 2 - e, -h / 2 - e, w + e * 2, h + e * 2, r + e); c.stroke(); c.restore(); } }
	c.scale(q * (1 - tk * 0.07), q * (1 - tk * 0.07)); c.fillStyle = o.latar; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, r); c.fill(); c.fillStyle = o.tinta; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, px * 0.04); c.restore();
}
/** Huruf harga menggelinding ke tempatnya satu per satu. @param {C} c @param {S} s @param {string} t @param {number} x pusat @param {number} y puncak @param {number} W @param {number} maksPx @param {number} d @param {string} warna */
function harga(c, s, t, x, y, W, maksPx, d, warna) {
	const h = { ...s.h, besar: false }, b = tata(c, t.replace(/\s/g, '\u00a0'), h, W, 9999, maksPx, 1); c.save(); pasang(c, h, b.px); c.fillStyle = warna; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; let l = x - b.w / 2; c.beginPath(); c.rect(0, y - b.px * 0.1, s.W, b.kap + b.px * 0.3); c.clip();
	[...t].forEach((k, i) => { const q = deras(antara(d, i * 0.045, 0.6)); c.fillText(k, l, y + b.kap + (1 - q) * b.kap * 1.5); l += c.measureText(k === ' ' ? '\u00a0' : k).width; }); c.restore(); return b;
}
/** Pita warna berisi deretan produk yang berjalan berlawanan arah. @param {C} c @param {S} s @param {number} d @param {string[]} warna @param {number} n @param {number} den */
function pita(c, { W, H, P }, d, warna, n, den) { const tb = H / n; for (let y = 0; y < n; y++) { const arah = y % 2 ? 1 : -1, t = Math.min(tb * 0.88, (W * 0.62) / P.rasio), sela = t * P.rasio * 1.12 + 30, off = (((d * W * 0.42 + y * sela * 0.37) * arah) % sel(sela) + sel(sela)) % sel(sela); c.save(); c.beginPath(); c.rect(0, Math.floor(y * tb), W, Math.ceil(tb) + 1); c.clip(); c.fillStyle = warna[y % warna.length]; c.fillRect(0, Math.floor(y * tb), W, Math.ceil(tb) + 1); for (let x = -1; x * sela < W + sela * 2; x++) produk(c, P, x * sela + off, (y + 0.5) * tb + (t * den) / 2, t * den, { putar: arah * 7, jatuh: 0.28 }); c.restore(); } }
const sel = (/** @type {number} */ v) => Math.max(1, v);
const goyang = (/** @type {number} */ d, /** @type {number} */ kuat) => (d < 0 ? [0, 0] : [Math.sin(d * 71) * kuat * Math.exp(-d * 9), Math.cos(d * 57) * kuat * Math.exp(-d * 9)]);

// ---------- gaya BERANI ----------
/** Kalimat pembuka dibagi per ketukan. @param {string} t @param {number} n */
export function pecah(t, n) { const k = t.trim().split(/\s+/).filter(Boolean); if (k.length <= n) return k; /** @type {string[]} */ const o = Array(n).fill(''); let i = 0; const total = k.join('').length; let jalan = 0; for (const x of k) { o[i] = (o[i] + ' ' + x).trim(); jalan += x.length; if (i < n - 1 && jalan >= (total * (i + 1)) / n) i++; } return o.filter(Boolean); }
/** @type {Adegan[]} */ const BERANI = [
	{ n: 'kait', ketuk: 4, cepat: (d, s) => (d % s.b) < 0.2, gambar(c, d, s) {
		const { W, H, P, w, b } = s, k = pecah(s.t.kait, 4), i = Math.min(3, Math.floor(d / b + 1e-6)), e = d - i * b, isi = k[Math.min(i, k.length - 1)], q = deras(antara(e, 0, 0.34)), macro = i % 2 === 1 && !P.kartu, latar = [w.gelap, w.ladang, w.aksen, w.ladang][i % 4];
		if (macro) studio(c, s, latar); else { c.fillStyle = latar; c.fillRect(0, 0, W, H); }
		if (macro) { const t = Math.max(H * 1.15, (W * 1.25) / P.rasio) * campur(1.22, 1, q) * (1 + e * 0.05); produk(c, P, W * (i === 1 ? 0.62 : 0.36), H * (i === 1 ? 1.12 : 1.3), t, { putar: (i === 1 ? -9 : 11) + (1 - q) * 14 }); }
		const n = isi.split(' ').length, z = campur(1.35, 1, q) * (1 + e * 0.03), warna = macro ? w.muda : [w.aksen, w.muda, w.gelap, w.muda][i % 4]; c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2);
		if (n === 1) penuh(c, isi, s.h, W / 2, H * 0.5, W * 0.9, H * (macro ? 0.34 : 0.56), warna); else { const bl = isi.split(' '), tinggi = (H * (macro ? 0.5 : 0.66)) / bl.length; bl.forEach((/** @type {string} */ x, /** @type {number} */ j) => penuh(c, x, s.h, W / 2, H / 2 + (j - (bl.length - 1) / 2) * tinggi, W * 0.9, tinggi * 0.88, warna)); } c.restore();
	} },
	{ n: 'jatuh', ketuk: 6, alih: 'tirai', cepat: (d) => d < 0.95, gambar(c, d, s, L) {
		const { W, H, P, w, b } = s, lantai = 0.83, jt = 0.2, q = antara(d, jt, 0.3), y = campur(-H * 0.12, H * lantai, q * q), e = d - jt - 0.3, tekan = e < 0 ? -0.1 * q : Math.exp(-e * 8) * Math.cos(e * 24) * 0.15, [gx, gy] = goyang(e, 20), nm = tata(c, s.t.nama, s.h, W * 0.92, H * 0.4, 620, 3), ny = H * 0.075, ulur = Math.min(1.9, (H * (nm.baris.length === 1 ? 0.3 : 0.36)) / nm.h), ruang = H * lantai - (ny + nm.h * ulur - nm.kap * ulur * (nm.baris.length === 1 ? 0.2 : 0.3)), t = muat(P, W * 0.9, ruang) * (1 + Math.max(0, e) * 0.02), dasar = P.nempel ? H * 1.01 : y;
		c.save(); c.translate(gx, gy); c.translate(W / 2, H / 2); c.scale(1.03, 1.03); c.translate(-W / 2, -H / 2); studio(c, s, w.ladang, lantai);
		c.save(); c.translate(W / 2, ny); c.scale(1, ulur); kata(c, nm, s.h, 0, 0, d - 0.42, { rata: 'tengah', warna: tinta(w.ladang) === '#ffffff' ? w.muda : w.gelap, jeda: 0.09, lama: 0.5, miring: 0 }); c.restore();
		// Garis hentakan saat produk mendarat
		if (e > 0 && e < 0.45 && !P.nempel) { const g = reda(antara(e, 0, 0.4)); c.save(); c.translate(W / 2, H * lantai); c.strokeStyle = w.muda; c.lineCap = 'round'; c.globalAlpha = 1 - antara(e, 0.2, 0.25); for (let i = 0; i < 9; i++) { const a = Math.PI + (Math.PI * (i + 0.5)) / 9, r0 = W * (0.3 + g * 0.3), r1 = r0 + W * 0.13 * (1 - g); c.lineWidth = 10 * (1 - g) + 1; c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * 0.42); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.42); c.stroke(); } c.restore(); }
		produk(c, P, W / 2, dasar, t, { sx: 1 + tekan, sy: 1 - tekan, putar: e < 0 ? (1 - q) * -16 : Math.sin(e * 1.5) * 1.6, tapak: jepit(q * 1.2 - 0.2) * 0.75, sinar: antara(d, b * 3, 0.9) }); c.restore();
	} },
	{ n: 'dekat', ketuk: 6, alih: 'cambuk', cepat: (d) => d < 0.4, gambar(c, d, s, L) {
		const { W, H, w, b, v } = s, sela = b * 3, i = d >= sela && !(v.klip && v.foto.length < 2) ? 1 : 0, dekat = i && v.foto.length < 2 ? 1.5 : 1, e = i ? d - sela : d, f = v.foto[i % v.foto.length];
		if (v.klip && !i) { const k = v.klip.kanvas, z = Math.max(W / k.width, H / k.height); c.drawImage(k, (W - k.width * z) / 2, (H - k.height * z) / 2, k.width * z, k.height * z); } else dalam(c, f, s, dekat * (1.02 + reda(antara(e, 0, 0.5)) * 0.05 + e * 0.045), campur(-0.9, 0.9, e / L), 0.36);
		if (i && e < 0.12) { c.fillStyle = `rgba(255,255,255,${0.75 * (1 - e / 0.12)})`; c.fillRect(0, 0, W, H); }
		teduh(c, s, w.gelap, 0.4); const j = tata(c, s.t.isi, s.h, W * 0.86, H * 0.27, 250, 3), sb = s.t.sub ? tata(c, s.t.sub, s.r, W * 0.8, H * 0.09, 46, 2) : null, bawah = H * 0.87, ys = bawah - (sb ? sb.h : 0), yj = ys - (sb ? 56 : 0) - j.h;
		// Baris terakhir diberi blok warna yang tersapu dari kiri
		const ak = j.baris.length - 1, q = deras(antara(d, 0.5 + ak * 0.12, 0.5)), by = yj + ak * j.jarak; c.fillStyle = w.aksen; if (j.baris.length > 1) c.fillRect(W * 0.07 - 20, by - j.px * 0.07, (j.baris[ak].w + 40) * q, j.kap + j.px * 0.14);
		const atas = { ...j, baris: j.baris.slice(0, j.baris.length > 1 ? -1 : 1) }; kata(c, atas, s.h, W * 0.07, yj, d - 0.2, { warna: w.muda, jeda: 0.08, miring: 0 }); if (j.baris.length > 1) kata(c, { ...j, baris: [j.baris[ak]] }, s.h, W * 0.07, by, d - 0.55 - ak * 0.1, { warna: w.gelap, jeda: 0.08, miring: 0 });
		if (sb) kata(c, sb, s.r, W * 0.07, ys, d - 0.95, { warna: w.muda, jeda: 0.03, miring: 0 });
	} },
	{ n: 'pola', ketuk: 4, alih: 'geser', cepat: (d) => d < 0.4, gambar(c, d, s) {
		const { W, H, P, w, b } = s; pita(c, s, d, [w.ladang, w.aksen, w.kontras, w.ladang], 4, 1 + Math.exp(-(d % b) * 7) * 0.08);
		const j = tata(c, s.t.ajak, s.h, W * 0.8, H * 0.28, 260, 3), q = deras(antara(d, 0.18, 0.4)), tb = j.h + j.px * 0.62; c.save(); c.translate(W / 2, H / 2); c.rotate((-5 * Math.PI) / 180); c.fillStyle = w.muda; c.fillRect(-W * 0.8 * q, -tb / 2, W * 1.6 * q, tb); if (q > 0.3) kata(c, j, s.h, 0, -j.h / 2, d - 0.3, { rata: 'tengah', warna: w.gelap, jeda: 0.08, miring: 0 }); c.restore();
	} },
	{ n: 'akhir', ketuk: 9, alih: 'bulat', cepat: (d) => d < 0.7, gambar(c, d, s) {
		const { W, H, P, w, b, t } = s; c.fillStyle = w.gelap; c.fillRect(0, 0, W, H); const ada = !!t.harga, blok = H * (ada ? 0.52 : 0.58), r = deras(antara(d, 0.08, 0.6)), den = 1 + Math.exp(-(d % b) * 6) * 0.012;
		c.save(); c.beginPath(); c.rect(0, 0, W, blok * r); c.clip(); studio(c, s, w.ladang, 0, 0.5); const nm = tata(c, t.nama, s.h, W * 1.02, H * 0.5, 900, 1); c.save(); c.globalAlpha = 0.16; for (let i = 0; i < 6; i++) { const lbr = nm.w + nm.px * 0.22, o = ((d * 130 * (i % 2 ? 1 : -1)) % lbr + lbr) % lbr; pasang(c, s.h, nm.px); c.fillStyle = w.gelap; c.textBaseline = 'alphabetic'; for (let x = -1; x < 3; x++) c.fillText(s.h.besar ? t.nama.toLocaleUpperCase('id') : t.nama, x * lbr + o, (i + 1) * nm.kap * 1.13 - nm.kap * 0.1); } c.restore(); c.restore();
		const tg = muat(P, W * 0.8, blok * 0.84), pq = pegas(d - 0.22, 1.5, 6.5); if (d > 0.22) { c.save(); if (P.nempel) { c.beginPath(); c.rect(0, 0, W, blok); c.clip(); } produk(c, P, W / 2, blok + (P.nempel ? 2 : tg * 0.06) + (1 - pq) * H * 0.3, tg * den, { putar: Math.sin(d * 1.3) * 1.5, jatuh: 0.3, sinar: antara(d, b * 5, 1) }); c.restore(); }
		let y = blok + H * 0.055; if (ada) { if (t.coret) { pasang(c, s.r, 46); c.fillStyle = w.muda; c.textAlign = 'center'; c.textBaseline = 'top'; c.globalAlpha = 0.7 * antara(d, 0.5, 0.3); c.fillText(t.coret, W / 2, y - 26); const l = c.measureText(t.coret).width; c.fillRect(W / 2 - l / 2 - 8, y - 5, (l + 16) * deras(antara(d, 0.8, 0.4)), 4); c.globalAlpha = 1; y += 44; } const h = harga(c, s, t.harga, W / 2, y, W * 0.88, 420, d - b, w.aksen); y += h.kap + H * 0.028; }
		const j = tata(c, ada ? t.tutup : t.tutup || t.nama, ada ? s.r : s.h, W * 0.82, H * (ada ? 0.08 : 0.14), ada ? 70 : 190, 2); kata(c, j, ada ? s.r : s.h, W / 2, y, d - b * 1.8, { rata: 'tengah', warna: w.muda, jeda: 0.05, miring: 0 });
		tombol(c, s, t.tombol, W / 2, H * 0.875, d - b * 2.6, { latar: w.muda, tinta: w.gelap, bulat: 18, px: 56, tekan: b * 2.4 }); pasang(c, s.r, 38); c.fillStyle = w.muda; c.globalAlpha = antara(d, b * 3, 0.4) * 0.85; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t.merek, W / 2, H * 0.945); c.globalAlpha = 1;
	} }
];
// ---------- gaya ELEGAN ----------
/** @type {HTMLCanvasElement | null} */ let _sorot = null;
/** Produk yang hanya terlihat di bagian yang terkena cahaya. @param {S['P']} P @param {number} q @param {number} lebar */
function tersorot(P, q, lebar) { const w = Math.round(P.w * 0.8), h = Math.round(P.h * 0.8); if (!_sorot || _sorot.width !== w || _sorot.height !== h) _sorot = kanvas(w, h); const x = pena(_sorot), p = campur(-lebar, 1 + lebar, q) * w, g = x.createLinearGradient(p - lebar * w, 0, p + lebar * w, h * 0.4); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-in'; x.drawImage(P.g, 0, 0, w, h); return _sorot; }
/** @type {HTMLCanvasElement | null} */ let _jendela = null;
/** Bayangan kusen jendela dan dedaunan yang bergeser pelan. */
function cahayaJendela() { if (_jendela) return _jendela; const k = kanvas(360, 560), x = pena(k); x.fillStyle = '#000'; x.save(); x.translate(180, 280); x.transform(1, 0.32, -0.38, 1, 0, 0); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) x.fillRect(-104 + i * 108, -250 + j * 122, 98, 112); x.restore(); return (_jendela = siluet(buram(k, 9), '#fff')); }
/** @param {C} c @param {S} s @param {number} d @param {number} kuat */
const gobo = (c, { W, H }, d, kuat) => { c.save(); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = kuat; c.drawImage(cahayaJendela(), -W * 0.12 + d * 26, -H * 0.04 + d * 8, W * 1.25, H * 0.98); c.restore(); };
const atasLadang = (/** @type {S} */ s) => (tinta(s.w.ladang) === '#ffffff' ? s.w.muda : s.w.gelap);
/** @type {Adegan[]} */ const ELEGAN = [
	{ n: 'cahaya', ketuk: 4, gambar(c, d, s, L) {
		const { W, H, P, w } = s; c.fillStyle = w.gelap; c.fillRect(0, 0, W, H); const q = lembut(antara(d, 0.15, L * 0.95)), g = c.createRadialGradient(W * campur(0.1, 0.8, q), H * 0.46, 0, W * campur(0.1, 0.8, q), H * 0.46, W * 0.9); g.addColorStop(0, w.ladang + '4d'); g.addColorStop(1, w.ladang + '00'); c.fillStyle = g; c.fillRect(0, 0, W, H);
		const t = muat(P, W * 0.96, H * 0.66) * (1.1 - q * 0.06), bw = t * P.rasio, x = W / 2, y = P.nempel ? H * 1.01 : H * 0.5 + t / 2 - H * 0.04; c.save(); c.globalAlpha = 0.07; c.drawImage(P.g, x - bw / 2, y - t, bw, t); c.restore(); c.drawImage(tersorot(P, q, 0.55), x - bw / 2, y - t, bw, t); teduh(c, s, w.gelap, 0.62);
		const j = tata(c, s.t.kait, { ...s.h, miring: true }, W * 0.8, H * 0.18, 150, 3); kata(c, j, { ...s.h, miring: true }, W / 2, H * 0.9 - j.h, d - 0.35, { rata: 'tengah', warna: w.muda, jeda: 0.13, lama: 1.1, miring: 2 });
	} },
	{ n: 'ruang', ketuk: 5, alih: 'larut', gambar(c, d, s, L) {
		const { W, H, P, w } = s, z = 1 + (d / L) * 0.05, nm = tata(c, s.t.nama, s.h, W * 0.9, H * 0.3, 330, 3), ny = H * 0.1, dasar = P.nempel ? H * 1.01 : H * 0.87, t = muat(P, W * 0.8, dasar - (ny + nm.h - nm.kap * 0.12)); studio(c, s, w.ladang, 0.79, 0.4); gobo(c, s, d, 0.85);
		c.save(); c.translate(W / 2, H * 0.6); c.scale(z, z); c.translate(-W / 2, -H * 0.6); kata(c, nm, s.h, W / 2, ny, d - 0.35, { rata: 'tengah', warna: atasLadang(s), jeda: 0.14, lama: 1.2, miring: 2 }); produk(c, P, W / 2, dasar, t, { tapak: 0.62, sinar: antara(d, 1.4, 1.8) }); c.restore();
	} },
	{ n: 'jendela', ketuk: 5, alih: 'larut', gambar(c, d, s, L) {
		const { W, H, w, v } = s, q = lembut(antara(d, 0.05, 1.3)), f = v.foto[0]; c.fillStyle = w.muda; c.fillRect(0, 0, W, H); const lb = campur(W * 0.52, W, q), tg = campur(H * 0.46, H, q); c.save(); c.beginPath(); c.rect((W - lb) / 2, (H - tg) / 2, lb, tg); c.clip();
		if (v.klip) { const k = v.klip.kanvas, z = Math.max(W / k.width, H / k.height); c.drawImage(k, (W - k.width * z) / 2, (H - k.height * z) / 2, k.width * z, k.height * z); } else dalam(c, f, s, 1.16 - q * 0.12 + d * 0.022, campur(-0.8, 0.8, d / L), 0.4); teduh(c, s, w.gelap, 0.48, q); c.restore();
		const j = tata(c, s.t.isi, s.h, W * 0.82, H * 0.2, 170, 3), sb = s.t.sub ? tata(c, s.t.sub, s.r, W * 0.76, H * 0.07, 42, 2) : null, ys = H * 0.89 - (sb ? sb.h : 0), yj = ys - (sb ? 62 : 0) - j.h; kata(c, j, s.h, W * 0.08, yj, d - 1, { warna: w.muda, jeda: 0.11, lama: 1.1, miring: 2 }); if (sb) kata(c, sb, s.r, W * 0.08, ys, d - 1.6, { warna: w.muda, jeda: 0.04, lama: 0.9, miring: 0 });
	} },
	{ n: 'rinci', ketuk: 3, alih: 'larut', gambar(c, d, s, L) {
		const { W, H, P, w } = s, a = v2(s), j = tata(c, s.t.ajak, { ...s.h, miring: true }, W * 0.84, H * 0.2, 190, 3); studio(c, s, a, 0, 0.7); gobo(c, s, d + 3, 0.5); const t = Math.max(H * 0.85, (W * 1.15) / P.rasio) * (1.04 + (d / L) * 0.05); if (P.kartu) produk(c, P, W / 2, H * 0.78, muat(P, W * 0.76, H * 0.6), { jatuh: 0.35 }); else produk(c, P, W * 0.74 - (d / L) * W * 0.05, H * 0.115 + j.h + t * 1.02 - (d / L) * H * 0.03, t, { putar: 5 - (d / L) * 3, jatuh: 0.3 });
		kata(c, j, { ...s.h, miring: true }, W * 0.08, H * 0.085, d - 0.3, { warna: tinta(a) === '#ffffff' ? w.muda : w.gelap, jeda: 0.12, lama: 1, miring: 2 });
	} },
	{ n: 'akhir', ketuk: 6, alih: 'larut', gambar(c, d, s, L) {
		const { W, H, P, w, t } = s, at = atasLadang(s); studio(c, s, w.ladang, 0.57, 0.6); gobo(c, s, d, 0.7); const tg = muat(P, W * 0.72, H * 0.45); pasang(c, s.r, 36); c.fillStyle = at; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = antara(d, 0.4, 0.8); c.fillText(t.merek, W / 2, H * 0.075); c.globalAlpha = 1;
		if (P.nempel) { c.save(); c.beginPath(); c.rect(0, 0, W, H * 0.62); c.clip(); produk(c, P, W / 2, H * 0.625, tg * 1.1, {}); c.restore(); } else produk(c, P, W / 2, H * 0.62, tg * (1 + (d / L) * 0.025), { tapak: 0.6, sinar: antara(d, 1.8, 1.6) });
		const j = tata(c, t.tutup || t.nama, s.h, W * 0.84, H * 0.12, 128, 2); let y = H * 0.68; kata(c, j, s.h, W / 2, y, d - 0.5, { rata: 'tengah', warna: at, jeda: 0.1, lama: 1, miring: 2 }); y += j.h + H * 0.042;
		if (t.harga) { const h = tata(c, t.harga, s.r, W * 0.7, 9999, 62, 1); kata(c, h, s.r, W / 2, y, d - 1, { rata: 'tengah', warna: at, jeda: 0.06, lama: 0.9, miring: 0 }); if (t.coret) { pasang(c, s.r, 40); c.globalAlpha = 0.6 * antara(d, 1.3, 0.6); c.fillText(t.coret, W / 2, y + h.h + 50); const l = c.measureText(t.coret).width; c.fillRect(W / 2 - l / 2 - 6, y + h.h + 49, l + 12, 3); c.globalAlpha = 1; } }
		tombol(c, s, t.tombol, W / 2, H * 0.905, d - 1.4, { latar: at, tinta: at === w.muda ? w.gelap : w.muda, px: 44, bulat: 10, tekan: 1.6 });
	} }
];
/** Warna kedua yang satu rona tetapi berlawanan terang. @param {S} s */
const v2 = (s) => (tinta(s.w.ladang) === '#ffffff' ? s.w.aksen : s.w.kontras);
// ---------- gaya CERIA ----------
/** @param {C} c @param {number} x @param {number} y @param {number} r @param {number} d */
function gumpal(c, x, y, r, d) { c.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, k = r * (1 + 0.05 * Math.sin(a * 3 + d * 1.7) + 0.035 * Math.sin(a * 5 - d * 2.3)); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fill(); }
/** Tulisan di atas stiker miring yang memantul masuk. @param {C} c @param {S} s @param {string} t @param {number} x @param {number} y @param {number} px @param {number} d @param {{ latar: string, tinta: string, putar: number, maks?: number }} o */
function stiker(c, s, t, x, y, px, d, o) { if (d <= 0) return; const q = pegas(d, 2.3, 7.5), b = tata(c, t, s.h, o.maks ?? s.W * 0.84, 9999, px, 1); c.save(); c.translate(x, y); c.rotate(((o.putar + (1 - q) * 14) * Math.PI) / 180); c.scale(q, q); const w = b.w + b.px * 0.78, h = b.kap + b.px * 0.86; c.fillStyle = 'rgba(0,0,0,.13)'; c.beginPath(); c.roundRect(-w / 2 + 6, -h / 2 + 14, w, h, h * 0.32); c.fill(); c.fillStyle = o.latar; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h * 0.32); c.fill(); pasang(c, s.h, b.px); c.fillStyle = o.tinta; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(t, 0, b.kap / 2); c.restore(); }
/** Potongan kertas yang menyembur lalu jatuh; letaknya tetap di setiap pemutaran. @param {C} c @param {S} s @param {number} d @param {number} x @param {number} y @param {string[]} warna */
function kertas(c, { W }, d, x, y, warna) { if (d <= 0 || d > 2.4) return; for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 + (((i * 47) % 100) / 100 - 0.5) * 2.6, v = W * (0.9 + ((i * 31) % 100) / 95), k = (1 - Math.exp(-d * 2.4)) / 2.4, px = x + Math.cos(a) * v * k * 1.5, py = y + Math.sin(a) * v * k * 1.7 + 620 * d * d, u = 16 + (i % 4) * 7; c.save(); c.globalAlpha = jepit((2.4 - d) * 2); c.translate(px, py); c.rotate(d * (3 + (i % 5)) * (i % 2 ? 1 : -1)); c.scale(1, Math.cos(d * 7 + i)); c.fillStyle = warna[i % warna.length]; c.beginPath(); if (i % 3) c.roundRect(-u, -u * 0.45, u * 2, u * 0.9, u * 0.3); else c.arc(0, 0, u * 0.6, 0, 7); c.fill(); c.restore(); } }
/** @type {Adegan[]} */ const CERIA = [
	{ n: 'sapa', ketuk: 4, cepat: (d, s) => (d % s.b) < 0.13, gambar(c, d, s) {
		const { W, H, P, w, b } = s, k = pecah(s.t.kait, 4), den = Math.abs(Math.sin((d / b) * Math.PI)); studio(c, s, w.ladang); c.fillStyle = w.muda; gumpal(c, W / 2, H * 0.98, W * 0.78 * pegas(d + 0.2, 1.6, 6), d); const t = muat(P, W * 0.95, H * 0.56), q = pegas(d - 0.05, 1.7, 6); produk(c, P, W / 2, H * (P.nempel ? 1.01 : 0.99) + (1 - q) * H * 0.4 - (P.nempel ? 0 : den * 26), t, { putar: Math.sin((d / b) * Math.PI) * 4, sx: 1 + (1 - den) * 0.02, sy: 1 - (1 - den) * 0.03, jatuh: 0.16 });
		const warna = [[w.gelap, w.muda], [w.aksen, w.gelap], [w.muda, w.gelap], [w.kontras, '#ffffff']], tg = Math.min(H * 0.105, (H * 0.37) / k.length); k.forEach((x, i) => stiker(c, s, x, W * (0.5 + [-0.09, 0.08, -0.05, 0.07][i]), H * 0.105 + i * tg, 122, d - i * b, { latar: warna[i][0], tinta: warna[i][1], putar: [-5, 4, -3, 5][i], maks: W * 0.62 }));
	} },
	{ n: 'letus', ketuk: 6, alih: 'bulat', cepat: (d) => d < 0.6, gambar(c, d, s) {
		const { W, H, P, w, b } = s; studio(c, s, w.muda); const q = pegas(d - 0.12, 1.5, 6), cy = H * 0.6; c.fillStyle = w.aksen; gumpal(c, W / 2, cy, W * 0.445 * q, d); c.save(); c.globalAlpha = 0.35; c.fillStyle = w.muda; gumpal(c, W / 2, cy, W * 0.33 * pegas(d - 0.24, 1.5, 6), d + 2); c.restore();
		const nm = tata(c, s.t.nama, s.h, W * 0.88, H * 0.2, 210, 3), ny = H * 0.085; pasang(c, s.h, nm.px); let n = 0; nm.baris.forEach((br, i) => br.kata.forEach((kt) => { let x = W / 2 - br.w / 2 + kt.x; for (const hr of kt.t) { const e = d - 0.4 - n++ * 0.035, z = pegas(e, 2.4, 7), lb = c.measureText(hr).width; if (e > 0) { c.save(); c.translate(x + lb / 2, ny + nm.kap + i * nm.jarak - Math.max(0, Math.sin(Math.PI * antara(d, b * 3 + n * 0.03, 0.34))) * 34); c.scale(z, z); c.rotate((1 - z) * 0.5); c.fillStyle = w.gelap; c.textAlign = 'center'; c.fillText(hr, 0, 0); c.restore(); } x += lb; } }));
		const atas = ny + nm.h + H * 0.03, t = Math.min(muat(P, W * 0.86, H * 0.58), H * 0.9 - atas), p = pegas(d - 0.2, 1.9, 5.5), y = P.nempel ? H * 1.01 : Math.max(atas + t, cy + t * 0.52); produk(c, P, W / 2, y - (P.nempel ? 0 : Math.abs(Math.sin((d / b / 2) * Math.PI)) * 18), t * Math.max(0.01, p), { putar: (1 - p) * -20 + Math.sin(d * 2) * 2.5, jatuh: 0.2, sinar: antara(d, b * 4, 0.8) }); kertas(c, s, d - 0.3, W / 2, cy, [w.kontras, w.ladang, w.gelap, w.aksen]);
	} },
	{ n: 'bingkai', ketuk: 6, alih: 'cambuk', cepat: (d) => d < 0.42, gambar(c, d, s, L) {
		const { W, H, w, v, b } = s, q = pegas(d - 0.1, 1.5, 6.5), f = v.foto[v.foto.length > 1 && d > b * 3 ? 1 : 0], x = W * 0.07, y = H * 0.065, lb = W * 0.86, tg = H * 0.56; studio(c, s, w.ladang); c.save(); c.translate(W / 2, y + tg / 2); c.rotate(((1 - q) * -8 + Math.sin(d * 1.2) * 0.8) * (Math.PI / 180)); c.scale(q, q); c.translate(-W / 2, -y - tg / 2); c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.roundRect(x + 8, y + 24, lb, tg, 76); c.fill(); c.beginPath(); c.roundRect(x, y, lb, tg, 76); c.clip(); c.translate(x, y);
		if (v.klip) { const k = v.klip.kanvas, z = Math.max(lb / k.width, tg / k.height); c.drawImage(k, (lb - k.width * z) / 2, (tg - k.height * z) / 2, k.width * z, k.height * z); } else dalam(c, f, { ...s, W: lb, H: tg }, 1.05 + d * 0.05, campur(-1, 1, d / L), 0.5); c.restore();
		const j = tata(c, s.t.isi, s.h, W * 0.86, H * 0.17, 128, 3), yj = y + tg + H * 0.065; kata(c, j, s.h, W / 2, yj, d - 0.4, { rata: 'tengah', warna: w.gelap, jeda: 0.08, pantul: true }); if (s.t.sub) { const sb = tata(c, s.t.sub, s.r, W * 0.8, H * 0.08, 50, 2); kata(c, sb, s.r, W / 2, yj + j.h + H * 0.04, d - 0.9, { rata: 'tengah', warna: w.gelap, jeda: 0.04, miring: 0 }); }
	} },
	{ n: 'ramai', ketuk: 4, alih: 'geser', cepat: (d) => d < 0.42, gambar(c, d, s) { const { W, H, w, b } = s, k = pecah(s.t.ajak, 3); pita(c, s, d * 0.8, [w.aksen, w.muda, w.ladang], 3, 1 + Math.exp(-(d % b) * 6) * 0.06); const tg = H * 0.108; k.forEach((x, i) => stiker(c, s, x, W * (0.5 + [-0.05, 0.05, -0.03][i]), H / 2 + (i - (k.length - 1) / 2) * tg, 142, d - 0.25 - i * b * 0.5, { latar: [w.gelap, w.kontras, w.gelap][i], tinta: i === 1 ? '#ffffff' : w.muda, putar: [-5, 4, -3][i], maks: W * 0.74 })); } },
	{ n: 'akhir', ketuk: 8, alih: 'bulat', cepat: (d) => d < 0.6, gambar(c, d, s) {
		const { W, H, P, w, b, t } = s, den = Math.abs(Math.sin((d / b / 2) * Math.PI)); studio(c, s, w.aksen); c.fillStyle = w.muda; const pq = pegas(d - 0.1, 1.4, 6); c.beginPath(); c.ellipse(W / 2, H * 1.0, W * 1.02 * pq, H * 0.44 * pq, 0, 0, 7); c.fill(); c.fillStyle = w.gelap; pasang(c, s.r, 42); c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = antara(d, 0.3, 0.3); c.fillText(t.merek, W / 2, H * 0.06); c.globalAlpha = 1;
		const tg = muat(P, W * 0.8, H * 0.5), p = pegas(d - 0.2, 1.8, 6); c.save(); if (P.nempel) { c.beginPath(); c.rect(0, 0, W, H * 0.615); c.clip(); } produk(c, P, W / 2, H * 0.615 - (P.nempel ? 0 : den * 16) + (1 - p) * H * 0.35, tg, { putar: Math.sin(d * 1.8) * 2.5, tapak: 0.35, sinar: antara(d, b * 4, 0.8) }); c.restore();
		const j = tata(c, t.tutup || t.nama, s.h, W * 0.86, H * 0.12, 116, 2), yj = H * 0.675; kata(c, j, s.h, W / 2, yj, d - 0.6, { rata: 'tengah', warna: w.gelap, jeda: 0.08, pantul: true }); if (t.harga) stiker(c, s, t.harga, W * 0.5, yj + j.h + H * 0.072, 118, d - b * 2, { latar: w.kontras, tinta: '#ffffff', putar: -4, maks: W * 0.6 }); tombol(c, s, t.tombol, W / 2, H * 0.915, d - b * 2.8, { latar: w.gelap, tinta: w.muda, px: 50, tekan: b * 2.2 }); kertas(c, s, d - b * 2, W / 2, H * 0.55, [w.kontras, w.ladang, w.gelap]);
	} }
];
/** @type {Record<Gaya, Adegan[]>} */ const ADEGAN = { berani: BERANI, elegan: ELEGAN, ceria: CERIA };
// ---------- jalannya film ----------
const ALIH = 0.42;
/** @param {Gaya} gaya */
export function jadwal(gaya) { const b = GAYA[gaya].bingkai / FPS; let t = 0; return ADEGAN[gaya].map((a) => { const o = { a, mulai: t, lama: a.ketuk * b }; t += o.lama; return o; }); }
export const lamaGerak = (/** @type {Gaya} */ g) => { const j = jadwal(g); return j[j.length - 1].mulai + j[j.length - 1].lama; };
/** @param {C} c @param {number} W @param {number} H @param {Bahan} v @param {number} t */
function satu(c, W, H, v, t) {
	const g = GAYA[v.gaya], jd = jadwal(v.gaya); let i = jd.length - 1; while (i > 0 && t < jd[i].mulai) i--; const x = jd[i], d = t - x.mulai, s = /** @type {S} */ ({ W, H, b: g.bingkai / FPS, h: g.judul, r: g.isi, v, P: v.produk, w: v.warna, t: v.teks }), q = antara(d, 0, ALIH);
	const main = (/** @type {typeof x} */ y, /** @type {number} */ e) => { c.save(); y.a.gambar(c, e, s, y.lama); c.restore(); }; if (!i || q >= 1 || !x.a.alih) return main(x, d); const l = jd[i - 1], e = l.lama + d;
	if (x.a.alih === 'cambuk' || x.a.alih === 'geser') { const p = duaD(q), tegak = x.a.alih === 'geser', D = tegak ? H : W; c.save(); c.translate(tegak ? 0 : -p * D, tegak ? -p * D : 0); c.beginPath(); c.rect(0, 0, W, H); c.clip(); main(l, e); c.restore(); c.save(); c.translate(tegak ? 0 : (1 - p) * D, tegak ? (1 - p) * D : 0); c.beginPath(); c.rect(0, 0, W, H); c.clip(); main(x, d); c.restore(); }
	else if (x.a.alih === 'bulat') { main(l, e); c.save(); c.beginPath(); c.arc(W / 2, H * 0.5, Math.hypot(W, H) * 0.55 * lembut(q), 0, 7); c.clip(); main(x, d); c.restore(); }
	else if (x.a.alih === 'tirai') { main(l, e); [v.warna.aksen, null].forEach((k, n) => { const p = lembut(antara(d, n * 0.09, ALIH - 0.09)); c.save(); c.beginPath(); c.moveTo(0, H + 2); c.lineTo(W, H + 2); c.lineTo(W, H - p * H * 1.12); c.lineTo(0, H - p * H * 1.12 + H * 0.12 * (1 - p)); c.closePath(); if (k) { c.fillStyle = k; c.fill(); } else { c.clip(); main(x, d); } c.restore(); }); }
	else { main(l, e); c.save(); c.globalAlpha = lembut(q); const k = lembaran(1, W, H), z = pena(k), asal = c; z.clearRect(0, 0, W, H); c = z; main(x, d); c = asal; c.drawImage(k, 0, 0); c.restore(); }
}
/** @type {HTMLCanvasElement[]} */ const _l = [];
const lembaran = (/** @type {number} */ i, /** @type {number} */ W, /** @type {number} */ H) => { if (!_l[i] || _l[i].width !== W || _l[i].height !== H) _l[i] = kanvas(W, H); return _l[i]; };
/** Satu bingkai jadi. @param {C} c @param {number} W @param {number} H @param {Bahan} v @param {number} t @param {number} [mutu] jumlah lapis blur gerakan */
export function gambarGerak(c, W, H, v, t, mutu = 7) {
	const jd = jadwal(v.gaya); let i = jd.length - 1; while (i > 0 && t < jd[i].mulai) i--; const d = t - jd[i].mulai, s = /** @type {any} */ ({ b: GAYA[v.gaya].bingkai / FPS }), cepat = (i > 0 && d < ALIH && jd[i].a.alih) || jd[i].a.cepat?.(d, s), n = cepat ? mutu : 1, H0 = Math.round((1080 * H) / W), z = W / 1080;
	const lukis = (/** @type {C} */ x, /** @type {number} */ e) => { x.save(); x.scale(z, z); satu(x, 1080, H0, v, e); x.restore(); }; if (n < 2) return lukis(c, t);
	const k = lembaran(0, W, H), x = pena(k); for (let j = 0; j < n; j++) { x.globalAlpha = 1; lukis(x, Math.max(jd[i].mulai, t + ((j / n) * 0.7) / FPS)); c.save(); c.globalAlpha = 1 / (j + 1); c.drawImage(k, 0, 0); c.restore(); }
}
/** Klip AI tampil di adegan ketiga setiap gaya; ini detik klip yang perlu dibuka untuk bingkai t, atau null. @param {Bahan} v @param {number} t */
export function detikKlip(v, t) { const x = jadwal(v.gaya)[2]; return v.klip && t >= x.mulai && t < x.mulai + x.lama + ALIH ? t - x.mulai : null; }
export const alat = { tata, kata, penuh, studio, muat, produk, teduh, tombol, gobo, gumpal, stiker, pasang, pita };
