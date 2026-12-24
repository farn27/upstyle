/** Warna iklan yang diturunkan dari produknya, dihitung di ruang OKLCH supaya terang dan pekatnya setara di semua rona. */
const kelin = (/** @type {number} */ v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), kegam = (/** @type {number} */ v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
/** @param {number} r @param {number} g @param {number} b 0..255 @returns {[number, number, number]} terang, pekat, rona (derajat) */
export function keOklch(r, g, b) {
	const [R, G, B] = [r, g, b].map((v) => kelin(v / 255)), l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, z = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s; return [L, Math.hypot(a, z), ((Math.atan2(z, a) * 180) / Math.PI + 360) % 360];
}
/** Pekatnya diturunkan sampai muat di layar biasa. @param {number} L @param {number} C @param {number} h */
export function oklch(L, C, h) {
	for (let k = C; ; k -= 0.005) {
		const a = Math.max(0, k) * Math.cos((h * Math.PI) / 180), z = Math.max(0, k) * Math.sin((h * Math.PI) / 180), l = (L + 0.3963377774 * a + 0.2158037573 * z) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * z) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * z) ** 3;
		const v = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
		if (k <= 0 || v.every((x) => x > -0.002 && x < 1.002)) return '#' + v.map((x) => Math.round(Math.max(0, Math.min(1, kegam(Math.max(0, Math.min(1, x))))) * 255).toString(16).padStart(2, '0')).join('');
	}
}
const jarak = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(((a - b + 540) % 360) - 180);
/** Rona utama, rona kedua, dan terang rata-rata produk. @param {Uint8ClampedArray} d piksel dengan alfa */
export function sifatProduk(d) {
	const r = new Float32Array(36); let L = 0, n = 0, pekat = 0;
	for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const [l, c, h] = keOklch(d[i], d[i + 1], d[i + 2]); L += l; n++; if (c > 0.045 && l > 0.2 && l < 0.97) { r[Math.floor(h / 10) % 36] += c; pekat += c; } }
	const halus = Array.from(r, (v, i) => v + 0.6 * (r[(i + 1) % 36] + r[(i + 35) % 36])), a = halus.indexOf(Math.max(...halus)), utama = a * 10 + 5; let dua = -1, bobot = 0; halus.forEach((v, i) => { if (jarak(i * 10 + 5, utama) >= 45 && v > bobot) { bobot = v; dua = i * 10 + 5; } });
	return { terang: n ? L / n : 0.5, pekat: n ? pekat / n : 0, berwarna: n > 0 && pekat / n > 0.018, utama: pekat ? utama : 60, dua: bobot > halus[a] * 0.12 ? dua : -1 };
}
/** @typedef {{ ladang: string, gelap: string, aksen: string, muda: string, kontras: string }} Warna */
/**
 * Beberapa pilihan warna untuk satu produk; pilihan pertama yang paling disarankan.
 * @param {ReturnType<typeof sifatProduk>} s @param {'berani' | 'elegan' | 'ceria'} gaya @returns {Warna[]}
 */
export function warnaProduk(s, gaya) {
	const h = s.berwarna ? s.utama : 75, lawan = s.dua >= 0 ? s.dua : (h + 165) % 360, buat = (/** @type {number} */ L, /** @type {number} */ C, /** @type {number} */ x, /** @type {number} */ y) => ({ ladang: oklch(L, C, x), gelap: oklch(0.21, 0.045, x), aksen: oklch(0.86, 0.17, y), muda: oklch(0.965, 0.018, y), kontras: oklch(0.64, 0.21, y) });
	if (gaya === 'elegan') return [[h, h], [lawan, h], [75, h]].map(([x, y], i) => ({ ladang: i === 2 ? oklch(0.88, 0.025, 80) : s.terang > 0.62 ? oklch(0.36, 0.055, x) : oklch(0.8, 0.045, x), gelap: oklch(0.17, 0.022, x), aksen: oklch(0.83, 0.09, y), muda: oklch(0.955, 0.012, y), kontras: oklch(0.52, 0.1, y) }));
	if (gaya === 'ceria') return [[lawan, h], [h, lawan], [h + 50, h]].map(([x, y]) => ({ ladang: oklch(0.87, 0.1, x % 360), gelap: oklch(0.28, 0.09, x % 360), aksen: oklch(0.8, 0.17, y % 360), muda: oklch(0.975, 0.02, x % 360), kontras: oklch(0.63, 0.2, y % 360) }));
	// Produk berwarna pekat paling menonjol di atas rona pucatnya sendiri; makanan (rona hangat) tidak diberi biru
	const hangat = h > 5 && h < 115, pasang = s.dua >= 0 ? s.dua : hangat ? 98 : (h + 150) % 360;
	if (s.pekat > 0.125) return [{ ...buat(0.85, 0.085, h, pasang), kontras: oklch(0.3, 0.09, h) }, buat(0.42, 0.1, (h + 180) % 360, pasang), buat(0.86, 0.16, 95, h)];
	const L = s.terang > 0.6 ? 0.56 : 0.72; return [{ ...buat(L, 0.19, h, pasang), kontras: oklch(0.6, 0.21, hangat ? 28 : pasang) }, { ...buat(s.terang > 0.6 ? 0.5 : 0.62, 0.21, hangat ? 28 : lawan, pasang), kontras: oklch(0.78, 0.16, 75) }, { ...buat(0.87, 0.17, 95, h), aksen: oklch(0.66, 0.21, 35) }];
}
/** Warna lengkap dari dua warna pilihan pemilik. @param {string} ladang @param {string} aksen @returns {Warna} */
export function lengkapi(ladang, aksen) { const u = (/** @type {string} */ h) => keOklch(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)), a = u(ladang), b = u(aksen); return { ladang, aksen, gelap: oklch(0.2, Math.min(0.045, a[1]), a[2]), muda: oklch(0.965, Math.min(0.018, b[1]), b[2]), kontras: oklch(0.58, Math.min(0.2, Math.max(a[1], b[1]) + 0.05), b[1] > 0.03 ? b[2] : a[2]) }; }
