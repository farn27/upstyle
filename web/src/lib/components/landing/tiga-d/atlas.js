// @ts-nocheck — kode numerik/WebGL, tipe tidak dirinci
/** atlas.js — satu tekstur 1024² berisi semua teks pada benda 3D (nota, papan nama, layar kecil). */
export function buatAtlas() {
	const S = 1024, kanvas = document.createElement('canvas');
	kanvas.width = kanvas.height = S;
	const c = /** @type {CanvasRenderingContext2D} */ (kanvas.getContext('2d'));
	/** @type {Record<string, number[]>} */ const petak = {};
	const huruf = (px, tebal = 800) => (c.font = `${tebal} ${px}px Manrope, system-ui, sans-serif`);
	const tulis = (t, x, y, w, rata = 'left') => { c.fillStyle = w; c.textAlign = /** @type {CanvasTextAlign} */ (rata); c.fillText(t, x, y); };
	const kotak = (x, y, w, h, r, warna) => { c.fillStyle = warna; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };
	const buat = (nama, x, y, w, h, gambar) => {
		c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); gambar(w, h); c.restore();
		petak[nama] = [(x + 1) / S, (y + h - 1) / S, (x + w - 1) / S, (y + 1) / S];
	};
	buat('rp', 0, 0, 160, 160, () => { huruf(84, 600); tulis('Rp', 80, 112, '#7d6641', 'center'); });
	buat('B', 164, 0, 200, 200, () => { huruf(150, 700); tulis('B', 100, 154, '#ffffff', 'center'); });
	buat('Bt', 672, 820, 200, 200, () => { huruf(150, 700); tulis('B', 100, 154, '#322c42', 'center'); });
	buat('papan', 368, 0, 420, 100, () => { huruf(54, 600); tulis('Kedai Sari', 210, 70, '#ffffff', 'center'); });
	buat('kalk', 368, 104, 300, 92, (w, h) => { huruf(60, 500); tulis('54.000', w - 14, 67, '#f5f3f7', 'right'); });
	buat('cabang', 672, 104, 220, 92, () => { huruf(48, 600); tulis('Cabang', 110, 64, '#ffffff', 'center'); });
	buat('struk', 0, 204, 260, 420, () => {
		huruf(26); tulis('KEDAI SARI', 130, 46, '#322c42', 'center');
		c.fillStyle = '#c9c3dd'; for (let i = 0; i < 12; i++) c.fillRect(18 + i * 19, 68, 11, 3);
		huruf(21, 600);
		[['Kopi Susu ×3', '54.000'], ['Donat ×1', '12.000'], ['Es Teh ×2', '16.000']].forEach(([a, b], i) => { tulis(a, 18, 108 + i * 36, '#4d4670'); tulis(b, 242, 108 + i * 36, '#4d4670', 'right'); });
		c.fillStyle = '#c9c3dd'; for (let i = 0; i < 12; i++) c.fillRect(18 + i * 19, 206, 11, 3);
		huruf(28); tulis('Total', 18, 252, '#322c42'); tulis('82.000', 242, 252, '#322c42', 'right');
		huruf(21, 600); tulis('Tunai', 18, 290, '#4d4670'); tulis('100.000', 242, 290, '#4d4670', 'right');
		tulis('Kembali', 18, 324, '#4d4670'); tulis('18.000', 242, 324, '#4d4670', 'right');
		for (let i = 0; i < 38; i++) { c.fillStyle = '#322c42'; c.fillRect(28 + i * 5.4, 350, [2, 3, 1.4, 4][(i * 7) % 4], 46); }
	});
	buat('kasir', 264, 204, 400, 280, (w, h) => {
		kotak(0, 0, w, h, 18, '#ffffff'); kotak(0, 0, 268, h, 18, '#f0edf4');
		['#cbc5d6', '#e4e0ea', '#a59dc6', '#e4e0ea', '#a59dc6', '#cbc5d6'].forEach((k, i) => { const x = 16 + (i % 3) * 82, y = 52 + Math.floor(i / 3) * 108; kotak(x, y, 72, 96, 10, '#ffffff'); kotak(x + 8, y + 8, 56, 46, 8, k); kotak(x + 8, y + 64, 44, 7, 3, '#322c42'); kotak(x + 8, y + 78, 30, 6, 3, '#b8b2cf'); });
		huruf(24); tulis('Kasir', 16, 36, '#322c42'); tulis('Total', 284, 44, '#4d4670');
		for (let i = 0; i < 3; i++) { kotak(284, 66 + i * 30, 60, 8, 4, '#b8b2cf'); kotak(362, 66 + i * 30, 24, 8, 4, '#322c42'); }
		huruf(27); tulis('82.000', 284, 188, '#322c42'); kotak(282, 210, 104, 50, 12, '#322c42'); huruf(24); tulis('Bayar', 334, 243, '#ffffff', 'center');
	});
	buat('buku', 668, 204, 240, 300, () => { huruf(44, 600); tulis('Buku', 24, 70, '#f8f6fa'); tulis('Kas', 24, 118, '#f8f6fa'); c.fillStyle = '#f8f6fa'; c.fillRect(24, 258, 70, 3); });
	buat('halaman', 264, 488, 300, 220, (w) => {
		huruf(19); tulis('Debit', 176, 26, '#322c42', 'center'); tulis('Kredit', 256, 26, '#8a80b4', 'center');
		c.fillStyle = '#d6d0ea'; for (let i = 0; i < 6; i++) c.fillRect(8, 36 + i * 32, w - 16, 2);
		for (let i = 0; i < 5; i++) { kotak(12, 48 + i * 32, 70 + ((i * 37) % 40), 8, 4, '#4d4670'); kotak(i % 2 ? 232 : 152, 48 + i * 32, 48, 8, 4, '#322c42'); }
	});
	buat('barkode', 568, 508, 200, 130, (w, h) => { for (let i = 0; i < 24; i++) { c.fillStyle = '#322c42'; c.fillRect(16 + i * 7, 18, [3, 5, 2, 4, 1.5][(i * 3) % 5], 66); } huruf(24, 700); tulis('KOPI 12×', w / 2, 114, '#322c42', 'center'); });
	buat('kartu', 772, 508, 240, 150, () => { kotak(94, 26, 120, 14, 7, '#322c42'); kotak(94, 54, 84, 11, 5, '#b8b2cf'); kotak(16, 106, 100, 26, 13, '#e4e0ea'); huruf(18, 700); tulis('Hadir', 66, 126, '#322c42', 'center'); huruf(20); tulis('08.00', 214, 126, '#4d4670', 'right'); c.fillStyle = '#cbc5d6'; c.beginPath(); c.arc(48, 54, 32, 0, 7); c.fill(); c.fillStyle = '#f5f3f7'; c.beginPath(); c.arc(48, 46, 12, 0, 7); c.fill(); c.beginPath(); c.arc(48, 86, 24, Math.PI, 0); c.fill(); });
	// kertas nota yang berulang untuk pita
	const kertas = document.createElement('canvas'); kertas.width = 256; kertas.height = 1024;
	const k = /** @type {CanvasRenderingContext2D} */ (kertas.getContext('2d')); k.fillStyle = '#f8f6fa'; k.fillRect(0, 0, 256, 1024);
	const baris = (t, x, y, ukuran, tebal, rata = 'left', warna = '#4b4460') => { k.font = `${tebal} ${ukuran}px Manrope, system-ui, sans-serif`; k.textAlign = /** @type {CanvasTextAlign} */ (rata); k.fillStyle = warna; k.fillText(t, x, y); };
	const garis = (y) => { k.fillStyle = '#c4bdd0'; for (let i = 0; i < 18; i++) k.fillRect(22 + i * 12, y, 7, 1.6); };
	const nota = (y, no, isi, total) => {
		baris('Kedai Sari', 128, y + 50, 24, 700, 'center', '#322c42'); baris(no, 128, y + 76, 14, 500, 'center'); garis(y + 98);
		isi.forEach(([n, h], i) => { baris(n, 22, y + 134 + i * 31, 17, 500); baris(h, 234, y + 134 + i * 31, 17, 500, 'right'); });
		const b = y + 134 + isi.length * 31; garis(b - 8); baris('Total', 22, b + 32, 22, 700, 'left', '#322c42'); baris(total, 234, b + 32, 22, 700, 'right', '#322c42');
		baris('Debit Kas Tunai', 22, b + 66, 14, 500); baris('Kredit Pendapatan', 22, b + 88, 14, 500); garis(y + 506);
	};
	nota(0, 'Nota 0128', [['Kopi Susu ×3', '54.000'], ['Donat ×1', '12.000'], ['Es Teh ×2', '16.000'], ['Roti Bakar ×1', '18.000']], '100.000');
	nota(512, 'Nota 0129', [['Kopi Susu ×1', '18.000'], ['Es Teh ×4', '32.000'], ['Donat ×2', '24.000']], '74.000');
	return { kanvas, petak, kertas };
}
