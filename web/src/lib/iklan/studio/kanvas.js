/**
 * Mesin gambar Studio Iklan. Semuanya berjalan di perangkat pemilik toko: tidak ada biaya, tidak ada foto yang dikirim ke mana pun
 * sampai ia menekan Simpan. Foto dan video memakai mesin yang sama supaya tampilannya satu keluarga.
 */
/** @typedef {{ x: number, y: number, w: number, h: number }} Kotak */
/** @typedef {{ jenis: 'judul' | 'sub' | 'harga' | 'tombol' | 'merek', teks: string, coret?: string }} Unsur */
/** @typedef {{ gambar: CanvasImageSource & { width: number, height: number } | null, bening?: boolean, tata: string, warna: string, aksen: string, huruf: string, judul?: string, sub?: string, harga?: string, coret?: string, tombol?: string, merek?: string, zoom?: number, gx?: number, gy?: number, masuk?: number, gerak?: number }} Desain */

export const UKURAN = /** @type {[string, string, number, number, string][]} */ ([['4:5', 'Feed tegak', 1080, 1350, 'Facebook dan Instagram, paling disarankan'], ['1:1', 'Persegi', 1080, 1080, 'Feed, marketplace, dan Google'], ['9:16', 'Story dan Reels', 1080, 1920, 'Story, Reels, dan TikTok'], ['1.91:1', 'Mendatar', 1200, 628, 'Google Display dan tautan']]);
export const TATA = /** @type {[string, string][]} */ ([['penuh', 'Foto penuh'], ['panel', 'Foto dan panel'], ['sorot', 'Produk di tengah'], ['promo', 'Harga besar'], ['majalah', 'Majalah'], ['polos', 'Foto saja']]);
export const HURUF = /** @type {[string, string][]} */ ([['Manrope', 'Manrope'], ['Montserrat', 'Montserrat'], ['Raleway', 'Raleway'], ['Georgia', 'Klasik']]);
/** Latar dan aksen yang sudah serasi. */
export const PALET = [['#1d4d40', '#f2c14e'], ['#f5efe6', '#1d4d40'], ['#8c2f1b', '#ffe0b2'], ['#14213d', '#fca311'], ['#ffffff', '#c2571a'], ['#2b2b2b', '#e9e4da'], ['#dfe9e2', '#25523f'], ['#f7d9d3', '#7a2333']];

const rgb = (/** @type {string} */ h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
const terang = (/** @type {string} */ h) => { const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const kontras = (/** @type {string} */ a, /** @type {string} */ b) => { const [x, y] = [terang(a), terang(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Hitam atau putih, mana yang lebih terbaca di atas warna ini. @param {string} w */
export const tinta = (w) => (kontras(w, '#ffffff') >= kontras(w, '#0a0f0d') ? '#ffffff' : '#0a0f0d');

/** @param {string | Blob} dari @returns {Promise<HTMLImageElement>} */
export function muatGambar(dari) {
	return new Promise((ya, tidak) => {
		const g = new Image(), sementara = typeof dari !== 'string', u = sementara ? URL.createObjectURL(dari) : dari;
		const selesai = () => { if (sementara) setTimeout(() => URL.revokeObjectURL(u), 1000); };
		if (!sementara && !u.startsWith('data:') && !u.startsWith('blob:')) g.crossOrigin = 'anonymous';
		g.onload = () => { selesai(); g.naturalWidth > 0 ? ya(g) : tidak(new Error('Gambarnya kosong.')); };
		g.onerror = () => { selesai(); tidak(new Error('Foto ini tidak bisa dibuka. Pakai JPG, PNG, atau WebP, atau unggah ulang dari galeri.')); };
		g.src = u;
	});
}
const kanvas = (/** @type {number} */ w, /** @type {number} */ h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** @param {any} g @param {number} maks sisi terpanjang */
export function kecilkan(g, maks) {
	const w = g.naturalWidth || g.width, h = g.naturalHeight || g.height, s = Math.min(1, maks / Math.max(w, h)), c = kanvas(w * s, h * s), x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
	x.imageSmoothingQuality = 'high'; x.drawImage(g, 0, 0, c.width, c.height);
	return c;
}
/** @param {HTMLCanvasElement} c @param {string} [tipe] @param {number} [mutu] @returns {Promise<Blob>} */
export const jadiBerkas = (c, tipe = 'image/jpeg', mutu = 0.92) => new Promise((ya, tidak) => c.toBlob((b) => (b ? ya(b) : tidak(new Error('Gambar gagal dibuat. Coba tutup aplikasi lain lalu ulangi.'))), tipe, mutu));

/**
 * Cahaya, kontras, dan warna pada data piksel. 0 = tidak diubah, rentang -100 sampai 100.
 * @param {Uint8ClampedArray} d @param {{ cahaya?: number, kontras?: number, warna?: number }} o
 */
export function sesuaikan(d, { cahaya = 0, kontras: k = 0, warna = 0 }) {
	const f = (1 + k / 100) ** 1.5, s = 1 + warna / 100, t = new Uint8ClampedArray(256);
	for (let i = 0; i < 256; i++) t[i] = (i / 255) ** (1 / 2 ** (cahaya / 80)) * 255 * f + 128 * (1 - f);
	for (let i = 0; i < d.length; i += 4) {
		const r = t[d[i]], g = t[d[i + 1]], b = t[d[i + 2]], y = 0.299 * r + 0.587 * g + 0.114 * b;
		d[i] = y + (r - y) * s; d[i + 1] = y + (g - y) * s; d[i + 2] = y + (b - y) * s;
	}
}
/** Setelan yang meratakan foto gelap atau pucat, dibaca dari sebaran terangnya. @param {Uint8ClampedArray} d */
export function setelanOtomatis(d) {
	const h = new Uint32Array(256); let n = 0;
	for (let i = 0; i < d.length; i += 16) { h[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++; n++; }
	const di = (/** @type {number} */ p) => { let j = 0; for (let i = 0; i < 256; i++) { j += h[i]; if (j >= n * p) return i; } return 255; };
	const batas = (/** @type {number} */ v, /** @type {number} */ m) => Math.round(Math.max(-m, Math.min(m, v)));
	const tengah = di(0.5) || 1, bentang = di(0.98) - di(0.02);
	return { cahaya: batas(80 * Math.log2(Math.log(tengah / 255) / Math.log(0.52)), 45) || 0, kontras: batas((200 - bentang) / 4, 25), warna: 8 };
}
/**
 * Buang latar polos: dimulai dari tepi foto, menjalar selama warnanya mirip. Tidak menebak bentuk benda,
 * jadi hanya tepat untuk foto berlatar rata, dan itu dikatakan apa adanya di halaman.
 * @param {ImageData} im @param {number} toleransi 5 sampai 60 @returns {number} bagian foto yang dibuang (0..1)
 */
export function buangLatar(im, toleransi) {
	const { data: d, width: w, height: h } = im, n = w * h, buang = new Uint8Array(n), antre = new Int32Array(n), t2 = (toleransi * 2.2) ** 2, dekat2 = (toleransi * 0.55 + 3) ** 2;
	let r = 0, g = 0, b = 0, m = 0;
	/** @type {number[]} */ const tepi = []; for (let x = 0; x < w; x++) tepi.push(x, (h - 1) * w + x); for (let y = 1; y < h - 1; y++) tepi.push(y * w, y * w + w - 1);
	// Warna latar = nilai tengah tepi foto, supaya benda yang menyentuh tepi tidak ikut menentukan
	const med = [0, 1, 2].map((k) => { const a = tepi.map((p) => d[p * 4 + k]).sort((x, y) => x - y); return a[a.length >> 1]; }); [r, g, b] = med;
	const mirip = (/** @type {number} */ i) => (d[i] - r) ** 2 + (d[i + 1] - g) ** 2 + (d[i + 2] - b) ** 2 <= t2;
	let awal = 0, akhir = 0;
	for (const p of tepi) if (!buang[p] && mirip(p * 4)) { buang[p] = 1; antre[akhir++] = p; }
	while (awal < akhir) {
		const p = antre[awal++], i = p * 4, x = p % w; m++;
		for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
			if (q < 0 || q >= n || buang[q]) continue;
			const j = q * 4; if (mirip(j) && (d[i] - d[j]) ** 2 + (d[i + 1] - d[j + 1]) ** 2 + (d[i + 2] - d[j + 2]) ** 2 <= dekat2) { buang[q] = 1; antre[akhir++] = q; }
		}
	}
	// Tepinya dilembutkan satu piksel supaya tidak bergerigi
	for (let p = 0; p < n; p++) { if (buang[p]) { d[p * 4 + 3] = 0; continue; } const x = p % w; let k = 0; if (x > 0) k += buang[p - 1]; if (x < w - 1) k += buang[p + 1]; if (p >= w) k += buang[p - w]; if (p < n - w) k += buang[p + w]; if (k) d[p * 4 + 3] = Math.round(d[p * 4 + 3] * (1 - k * 0.22)); }
	return m / n;
}
/** Potong tepi bening supaya produk mengisi bidangnya. @param {HTMLCanvasElement} c */
function rapatkan(c) {
	const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), { data: d } = x.getImageData(0, 0, c.width, c.height); let a = c.width, b = c.height, e = -1, f = -1;
	for (let y = 0; y < c.height; y++) for (let k = 0; k < c.width; k++) if (d[(y * c.width + k) * 4 + 3] > 40) { if (k < a) a = k; if (k > e) e = k; if (y < b) b = y; if (y > f) f = y; }
	if (e < a || f < b) return c;
	const o = kanvas(e - a + 1, f - b + 1); /** @type {CanvasRenderingContext2D} */ (o.getContext('2d')).drawImage(c, -a, -b);
	return o;
}
/**
 * Foto mentah menjadi foto siap pakai. @param {any} g @param {{ cahaya?: number, kontras?: number, warna?: number, buang?: boolean, toleransi?: number }} o @param {number} [maks]
 * @returns {{ kanvas: HTMLCanvasElement, dibuang: number }}
 */
export function olahFoto(g, o, maks = 1600) {
	const c = kecilkan(g, maks), x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true })), im = x.getImageData(0, 0, c.width, c.height); let dibuang = 0;
	if (o.buang) dibuang = buangLatar(im, o.toleransi ?? 22);
	if (o.cahaya || o.kontras || o.warna) sesuaikan(im.data, o);
	x.putImageData(im, 0, 0);
	return { kanvas: o.buang && dibuang > 0.02 && dibuang < 0.98 ? rapatkan(c) : c, dibuang };
}

/** @param {CanvasRenderingContext2D} c @param {Desain} o @param {Kotak} k @param {boolean} [muat] true = seluruh produk terlihat */
function taruhFoto(c, o, k, muat = false) {
	if (!o.gambar) { c.fillStyle = '#cfd6d2'; c.fillRect(k.x, k.y, k.w, k.h); return k; }
	const g = o.gambar, s = (muat ? Math.min : Math.max)(k.w / g.width, k.h / g.height) * (muat ? Math.min(1.25, o.zoom ?? 1) : Math.max(1, (o.zoom ?? 1) * (1 + 0.09 * (o.gerak ?? 0)))), w = g.width * s, h = g.height * s;
	const sisaX = muat ? k.w * 0.5 : w - k.w, sisaY = muat ? k.h * 0.5 : h - k.h, x = k.x + (k.w - w) / 2 + (sisaX / 2) * (o.gx ?? 0), y = k.y + (k.h - h) / 2 + (sisaY / 2) * (o.gy ?? 0);
	c.drawImage(g, x, y, w, h);
	return { x, y, w, h };
}
const bulat = (/** @type {CanvasRenderingContext2D} */ c, /** @type {Kotak} */ k, /** @type {number} */ r) => { const j = Math.min(r, k.w / 2, k.h / 2); c.beginPath(); c.moveTo(k.x + j, k.y); c.arcTo(k.x + k.w, k.y, k.x + k.w, k.y + k.h, j); c.arcTo(k.x + k.w, k.y + k.h, k.x, k.y + k.h, j); c.arcTo(k.x, k.y + k.h, k.x, k.y, j); c.arcTo(k.x, k.y, k.x + k.w, k.y, j); c.closePath(); };
/** @param {CanvasRenderingContext2D} c @param {string} teks @param {number} lebar @returns {string[]} */
export function bungkus(c, teks, lebar) {
	/** @type {string[]} */ const b = [];
	for (const p of teks.split('\n')) {
		let a = '';
		for (let kata of p.split(/\s+/).filter(Boolean)) {
			const x = a ? `${a} ${kata}` : kata;
			if (c.measureText(x).width <= lebar) { a = x; continue; }
			if (a) b.push(a);
			while (c.measureText(kata).width > lebar && kata.length > 1) { let n = kata.length; while (n > 1 && c.measureText(kata.slice(0, n)).width > lebar) n--; b.push(kata.slice(0, n)); kata = kata.slice(n); }
			a = kata;
		}
		if (a) b.push(a);
	}
	return b;
}
const SKALA = /** @type {const} */ ({ judul: [1, 800, 1.1], sub: [0.46, 500, 1.4], harga: [0.86, 800, 1.1], tombol: [0.42, 700, 1], merek: [0.38, 700, 1.2] });
const mudah = (/** @type {number} */ t) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

/**
 * Susun tulisan dari atas ke bawah, dikecilkan bersama-sama sampai pas di kotaknya. Tidak ada tulisan yang terpotong.
 * @param {CanvasRenderingContext2D} c @param {Unsur[]} unsur @param {Kotak} k
 * @param {{ besar: number, huruf: string, warna: string, aksen: string, rata?: 'kiri' | 'tengah', tegak?: 'atas' | 'tengah' | 'bawah', hargaBesar?: boolean, masuk?: number, latar?: string }} o @returns {Kotak}
 */
export function susun(c, unsur, k, o) {
	const isi = unsur.filter((u) => u.teks.trim()), huruf = `"${o.huruf}", Manrope, Arial, sans-serif`;
	const ukur = (/** @type {number} */ b) => {
		let y = 0;
		const baris = isi.map((u, i) => {
			const [f, tebal, lh] = SKALA[u.jenis], px = b * f * (o.hargaBesar && u.jenis === 'harga' ? 1.85 : 1); c.font = `${tebal} ${px}px ${huruf}`;
			const teks = u.jenis === 'tombol' || u.jenis === 'harga' ? [u.teks.trim()] : bungkus(c, u.teks.trim(), k.w), lebar = Math.max(0, ...teks.map((t) => c.measureText(t).width)); let coretDiBawah = false, lebarCoret = 0;
			if (u.coret) { c.font = `600 ${b * 0.44}px ${huruf}`; lebarCoret = c.measureText(u.coret).width; coretDiBawah = lebar + b * 0.3 + lebarCoret > k.w; }
			const t = u.jenis === 'tombol' ? px * 2.5 : teks.length * px * lh + (coretDiBawah ? b * 0.6 : 0), jarak = i ? b * (u.jenis === 'tombol' ? 0.55 : u.jenis === 'sub' ? 0.3 : 0.36) : 0; y += jarak;
			const r = { u, teks, px, tebal, lh, lebar, lebarCoret, coretDiBawah, t, y }; y += t; return r;
		});
		return { baris, tinggi: y, lebar: Math.max(0, ...baris.map((r) => (r.u.jenis === 'tombol' ? r.lebar + r.px * 2.4 : r.lebar))) };
	};
	let b = o.besar, u = ukur(b);
	for (let i = 0; i < 40 && (u.tinggi > k.h || u.lebar > k.w + 0.5); i++) { b *= 0.94; u = ukur(b); }
	const y0 = k.y + (o.tegak === 'bawah' ? k.h - u.tinggi : o.tegak === 'tengah' ? (k.h - u.tinggi) / 2 : 0), tengah = o.rata === 'tengah';
	c.textBaseline = 'alphabetic';
	u.baris.forEach((r, i) => {
		const m = o.masuk == null ? 1 : mudah(o.masuk * 2.2 - i * 0.28); if (m <= 0) return;
		c.save(); c.globalAlpha *= m; c.translate(0, (1 - m) * b * 0.45);
		const y = y0 + r.y; c.font = `${r.tebal} ${r.px}px ${huruf}`;
		if (r.u.jenis === 'tombol') {
			const w = r.lebar + r.px * 2.4, x = tengah ? k.x + (k.w - w) / 2 : k.x; c.fillStyle = o.aksen; bulat(c, { x, y, w, h: r.t }, r.px * 0.55); c.fill(); c.fillStyle = tinta(o.aksen); c.textAlign = 'center'; c.fillText(r.teks[0], x + w / 2, y + r.t / 2 + r.px * 0.35);
		} else {
			c.textAlign = 'left'; const sebaris = r.u.coret && !r.coretDiBawah, total = r.lebar + (sebaris ? b * 0.3 + r.lebarCoret : 0);
			c.fillStyle = r.u.jenis === 'harga' && o.latar && kontras(o.aksen, o.latar) >= 4 ? o.aksen : o.warna; if (r.u.jenis === 'sub') c.globalAlpha *= 0.88;
			r.teks.forEach((t, j) => c.fillText(t, tengah ? k.x + (k.w - (sebaris ? total : c.measureText(t).width)) / 2 : k.x, y + r.px * (0.82 + j * r.lh) + (r.lh - 1) * r.px * 0.5));
			if (r.u.coret) {
				const px = b * 0.44, x = r.coretDiBawah ? (tengah ? k.x + (k.w - r.lebarCoret) / 2 : k.x) : (tengah ? k.x + (k.w - total) / 2 : k.x) + r.lebar + b * 0.3, dasar = r.coretDiBawah ? y + r.px * r.lh + b * 0.46 : y + r.px * 0.86;
				c.font = `600 ${px}px ${huruf}`; c.fillStyle = o.warna; c.globalAlpha *= 0.75; c.fillText(r.u.coret, x, dasar); c.fillRect(x - px * 0.08, dasar - px * 0.36, r.lebarCoret + px * 0.16, Math.max(1.5, px * 0.075));
			}
		}
		c.restore();
	});
	return { x: k.x, y: y0, w: k.w, h: u.tinggi };
}

/** Gambar satu iklan utuh. @param {CanvasRenderingContext2D} c @param {number} W @param {number} H @param {Desain} o */
export function gambarIklan(c, W, H, o) {
	const s = Math.min(W, H), tegak = H / W > 1.6, datar = W / H > 1.4, p = s * 0.07, teksW = tinta(o.warna), masuk = o.masuk;
	// Di Story dan Reels, tombol aplikasi menutup bagian atas dan bawah
	const aman = { x: p, y: tegak ? H * 0.14 : p, w: W - p * 2, h: tegak ? H * 0.64 : H - p * 2 };
	const u = (/** @type {Unsur['jenis'][]} */ ...j) => /** @type {Unsur[]} */ (j.map((x) => ({ jenis: x, teks: o[x] || '', ...(x === 'harga' && o.coret && o.harga ? { coret: o.coret } : {}) })));
	const dasar = { huruf: o.huruf, aksen: o.aksen, masuk, latar: o.tata === 'penuh' && !o.bening ? undefined : o.warna };
	c.save(); c.imageSmoothingQuality = 'high'; c.clearRect(0, 0, W, H); c.fillStyle = o.warna; c.fillRect(0, 0, W, H);
	const produk = (/** @type {Kotak} */ k) => {
		c.save();
		if (o.bening) { c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = s * 0.035; c.shadowOffsetY = s * 0.018; taruhFoto(c, o, k, true); } else { bulat(c, k, s * 0.022); c.clip(); taruhFoto(c, o, k); }
		c.restore();
	};
	if (o.tata === 'polos') { if (o.bening) produk({ x: p, y: p, w: W - 2 * p, h: H - 2 * p }); else taruhFoto(c, o, { x: 0, y: 0, w: W, h: H }); }
	else if (o.tata === 'penuh') {
		if (o.bening) produk({ x: W * (datar ? 0.45 : 0.08), y: H * 0.08, w: W * (datar ? 0.5 : 0.84), h: H * (datar ? 0.84 : 0.5) }); else taruhFoto(c, o, { x: 0, y: 0, w: W, h: H });
		const g = datar ? c.createLinearGradient(0, 0, W * 0.75, 0) : c.createLinearGradient(0, H * 0.25, 0, H * (tegak ? 0.85 : 1)), arah = datar ? [0.86, 0.6, 0] : [0, 0.55, 0.88]; if (!o.bening && (o.judul || o.sub || o.harga || o.tombol || o.merek)) { arah.forEach((a, i) => g.addColorStop(i / 2, `rgba(10,14,12,${a})`)); c.fillStyle = g; c.fillRect(0, 0, W, H); }
		const w = o.bening ? teksW : '#ffffff';
		if (datar) susun(c, u('merek', 'judul', 'sub', 'harga', 'tombol'), { ...aman, w: W * 0.46 }, { ...dasar, besar: s * 0.125, warna: w, tegak: 'tengah' });
		else { if (o.merek && !o.bening) { const a = c.createLinearGradient(0, 0, 0, H * 0.24); a.addColorStop(0, 'rgba(10,14,12,.5)'); a.addColorStop(1, 'rgba(10,14,12,0)'); c.fillStyle = a; c.fillRect(0, 0, W, H * 0.24); } susun(c, u('merek'), { ...aman, h: s * 0.1 }, { ...dasar, besar: s * 0.1, warna: w }); susun(c, u('judul', 'sub', 'harga', 'tombol'), { ...aman, y: aman.y + aman.h * 0.42, h: aman.h * 0.58 }, { ...dasar, besar: s * 0.098, warna: w, tegak: 'bawah' }); }
	} else if (o.tata === 'panel') {
		const f = datar ? { x: 0, y: 0, w: W * 0.54, h: H } : { x: 0, y: 0, w: W, h: H * (tegak ? 0.52 : 0.6) }; c.save(); c.beginPath(); c.rect(f.x, f.y, f.w, f.h); c.clip();
		if (o.bening) { c.fillStyle = teksW === '#ffffff' ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.05)'; c.fillRect(f.x, f.y, f.w, f.h); produk({ x: f.x + f.w * 0.1, y: f.y + f.h * (tegak ? 0.2 : 0.1), w: f.w * 0.8, h: f.h * (tegak ? 0.72 : 0.8) }); } else taruhFoto(c, o, f); c.restore();
		susun(c, u('merek', 'judul', 'sub', 'harga', 'tombol'), datar ? { x: f.w + p, y: p, w: W - f.w - 2 * p, h: H - 2 * p } : { x: p, y: f.h + p * 0.8, w: W - 2 * p, h: (tegak ? H * 0.8 : H - p) - f.h - p * 0.8 }, { ...dasar, besar: s * (datar ? 0.115 : 0.085), warna: teksW, tegak: 'tengah' });
	} else if (o.tata === 'sorot') {
		const g = c.createRadialGradient(W / 2, H * 0.52, 0, W / 2, H * 0.52, Math.max(W, H) * 0.6); g.addColorStop(0, teksW === '#ffffff' ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
		if (datar) { produk({ x: W * 0.52, y: p, w: W * 0.48 - p, h: H - 2 * p }); susun(c, u('merek', 'judul', 'sub', 'harga', 'tombol'), { ...aman, w: W * 0.42 }, { ...dasar, besar: s * 0.12, warna: teksW, tegak: 'tengah' }); }
		else { const a = susun(c, u('merek', 'judul', 'sub'), { ...aman, h: aman.h * 0.32 }, { ...dasar, besar: s * 0.092, warna: teksW, rata: 'tengah' }), adaBawah = o.harga || o.tombol, tb = adaBawah ? aman.h * 0.2 : 0; if (adaBawah) susun(c, u('harga', 'tombol'), { ...aman, y: aman.y + aman.h - tb, h: tb }, { ...dasar, besar: s * 0.078, warna: teksW, rata: 'tengah', tegak: 'bawah' }); const y = a.y + a.h + p * 0.7; produk({ x: aman.x, y, w: aman.w, h: aman.y + aman.h - tb - y - (tb ? p * 0.5 : 0) }); }
	} else if (o.tata === 'promo') {
		if (datar) { produk({ x: W * 0.55, y: p, w: W * 0.45 - p, h: H - 2 * p }); susun(c, u('merek', 'judul', 'harga', 'sub', 'tombol'), { ...aman, w: W * 0.45 }, { ...dasar, besar: s * 0.1, warna: teksW, tegak: 'tengah', hargaBesar: true }); }
		else { const t = aman.h * 0.5; susun(c, u('merek', 'judul', 'harga', 'sub', 'tombol'), { ...aman, h: t }, { ...dasar, besar: s * 0.08, warna: teksW, hargaBesar: true }); produk({ x: aman.x, y: aman.y + t + p * 0.6, w: aman.w, h: (tegak ? H * 0.8 : H - p) - aman.y - t - p * 0.6 }); }
	} else {
		const f = datar ? { x: p, y: p, w: W * 0.5, h: H - 2 * p } : { x: p, y: tegak ? H * 0.14 : p, w: W - 2 * p, h: tegak ? H * 0.42 : H * 0.6 }; c.save(); c.beginPath(); c.rect(f.x, f.y, f.w, f.h); c.clip();
		if (o.bening) { c.fillStyle = teksW === '#ffffff' ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.05)'; c.fillRect(f.x, f.y, f.w, f.h); produk({ x: f.x + f.w * 0.1, y: f.y + f.h * 0.1, w: f.w * 0.8, h: f.h * 0.8 }); } else taruhFoto(c, o, f); c.restore();
		const t = datar ? { x: f.x + f.w + p, y: p, w: W - f.w - 3 * p, h: H - 2 * p } : { x: p, y: f.y + f.h + p * 0.7, w: W - 2 * p, h: (tegak ? H * 0.8 : H - p) - f.y - f.h - p * 0.7 }; c.fillStyle = o.aksen; c.fillRect(t.x, t.y, Math.min(t.w, s * 0.1), Math.max(2, s * 0.005));
		susun(c, u('merek', 'judul', 'sub', 'harga', 'tombol'), { ...t, y: t.y + s * 0.03, h: t.h - s * 0.03 }, { ...dasar, besar: s * 0.076, warna: teksW });
	}
	c.restore();
}
/** Huruf harus sudah dimuat sebelum digambar di kanvas. @param {string} huruf */
export const siapkanHuruf = (huruf) => (document.fonts ? Promise.all([500, 600, 700, 800].map((t) => document.fonts.load(`${t} 40px "${huruf}"`))).catch(() => []) : Promise.resolve([]));
/** @param {Blob} b @param {string} nama */
export function unduh(b, nama) { const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = nama; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
export const namaBerkas = (/** @type {string} */ s) => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'iklan';
/** @param {string} alamat @param {FormData} [f] @param {string} [metode] @returns {Promise<any>} */
export async function panggilApi(alamat, f, metode = f ? 'POST' : 'GET') {
	let r; try { r = await fetch(alamat, { method: metode, ...(f ? { body: f } : {}) }); } catch { throw new Error('Internet terputus. Coba lagi.'); }
	const j = await r.json().catch(() => null);
	if (!r.ok || !j?.success) throw new Error(j?.message || (r.status === 413 ? 'Berkasnya terlalu besar.' : 'Gagal. Coba lagi sebentar.'));
	return j.data;
}
/** Ukuran yang dikenal pembuat foto AI. @type {Record<string, string>} */
export const RASIO_AI = { '4:5': '4:5', '1:1': '1:1', '9:16': '9:16', '1.91:1': '16:9' };
