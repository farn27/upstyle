/**
 * Pembaca laporan CSV dari Meta Ads Manager, TikTok Ads Manager, dan Google Ads (bahasa Indonesia atau Inggris).
 * Isinya ditulis pihak luar: semua nilai dibatasi panjang dan jumlahnya, dan tidak pernah dijalankan.
 */
export const MAKS_CSV = 4 * 1024 * 1024, MAKS_BARIS = 20000;

const KOLOM = /** @type {Record<string, RegExp>} */ ({
	nama: /^(campaign name|campaign|nama kampanye|kampanye|nama iklan kampanye)$/,
	id: /^(campaign id|id kampanye|pengenal kampanye)$/,
	hari: /^(day|date|hari|tanggal|by day|per hari|berdasarkan hari|stat_time_day)$/,
	mulai: /^(reporting starts|awal pelaporan|pelaporan dimulai|mulai pelaporan)$/,
	sampai: /^(reporting ends|akhir pelaporan|pelaporan berakhir|berakhirnya pelaporan)$/,
	biaya: /^(amount spent|jumlah yang dibelanjakan|jumlah pembelanjaan|cost|biaya|spend|total cost|total biaya)$/,
	tayang: /^(impressions|impr|impresi|tayangan|tayang)$/,
	klikTautan: /^(link clicks|klik tautan|clicks destination|klik tujuan|klik destinasi)$/,
	klik: /^(clicks|klik|clicks all|klik semua|interactions|interaksi)$/,
	konversi: /^(purchases|pembelian|conversions|konversi|results|hasil|complete payment|website purchases)$/,
	mata: /^(currency code|currency|kode mata uang|mata uang)$/
});
/** "Amount spent (IDR)" → "amount spent". @param {string} s */
const rapiJudul = (s) => s.replace(/^\ufeff/, '').toLowerCase().replace(/\((idr|rp|rupiah)\)/g, '').replace(/[().:]/g, ' ').replace(/\s+/g, ' ').trim();

/** Angka gaya Indonesia atau Inggris: "1.234.567", "1,234.50", "Rp 25.000". @param {unknown} v */
export function bacaAngka(v) {
	const s = String(v ?? '').replace(/rp|idr|\s|\u00a0|"/gi, '');
	if (!s || /^[-–—]+$/.test(s)) return 0;
	if (!/^-?[\d.,]+%?$/.test(s)) return NaN;
	const t = s.replace('%', ''), koma = t.lastIndexOf(','), titik = t.lastIndexOf('.');
	if (koma >= 0 && titik >= 0) { const d = Math.max(koma, titik); return Number(t.slice(0, d).replace(/[.,]/g, '') + '.' + t.slice(d + 1)); }
	const p = Math.max(koma, titik);
	if (p < 0) return Number(t);
	return /^-?\d{1,3}([.,]\d{3})+$/.test(t) ? Number(t.replace(/[.,]/g, '')) : Number(t.replace(',', '.'));
}
const BULAN = /** @type {Record<string, number>} */ ({ jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 });
/** Tanggal ke YYYY-MM-DD; kosong bila tidak jelas. Garis miring dibaca hari/bulan kecuali bulannya > 12. @param {unknown} v */
export function bacaTanggal(v) {
	const s = String(v ?? '').trim().slice(0, 30);
	/** @type {number[] | null} */ let ymd = null;
	let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
	if (m) ymd = [Number(m[1]), Number(m[2]), Number(m[3])];
	else if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/))) ymd = Number(m[2]) > 12 ? [Number(m[3]), Number(m[1]), Number(m[2])] : [Number(m[3]), Number(m[2]), Number(m[1])];
	else if ((m = s.match(/^(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})/i))) ymd = [Number(m[3]), BULAN[m[2].toLowerCase()] || 0, Number(m[1])];
	else if ((m = s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i))) ymd = [Number(m[3]), BULAN[m[1].toLowerCase()] || 0, Number(m[2])];
	if (!ymd || ymd[0] < 2015 || ymd[0] > 2100) return '';
	const d = new Date(Date.UTC(ymd[0], ymd[1] - 1, ymd[2])), h = d.toISOString().slice(0, 10);
	return d.getUTCMonth() + 1 === ymd[1] && d.getUTCDate() === ymd[2] ? h : '';
}

/** @param {string} teks @param {string} pisah @returns {string[][]} */
export function pecahCsv(teks, pisah) {
	/** @type {string[][]} */ const hasil = [];
	/** @type {string[]} */ let baris = [];
	let sel = '', kutip = false;
	for (let i = 0; i < teks.length; i++) {
		const c = teks[i];
		if (kutip) { if (c === '"') { if (teks[i + 1] === '"') { sel += '"'; i++; } else kutip = false; } else sel += c; }
		else if (c === '"' && !sel) kutip = true;
		else if (c === pisah) { baris.push(sel); sel = ''; }
		else if (c === '\n' || c === '\r') { if (c === '\r' && teks[i + 1] === '\n') i++; baris.push(sel); sel = ''; if (baris.some((x) => x.trim())) hasil.push(baris); baris = []; if (hasil.length > MAKS_BARIS + 50) break; }
		else sel += c;
	}
	baris.push(sel);
	if (baris.some((x) => x.trim())) hasil.push(baris);
	return hasil;
}

/** Berkas dari Google Ads sering berupa UTF-16. @param {Uint8Array} b */
export const bacaTeks = (b) => new TextDecoder(b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8').decode(b);

/**
 * @param {string} teks @param {string} hariIni
 * @returns {{ baris: { nama: string, id: string, tanggal: string, biaya: number, tayang: number, klik: number, konversi: number }[], dilewati: number, dirata: boolean, galat?: string }}
 */
export function bacaLaporan(teks, hariIni) {
	const gagal = (/** @type {string} */ galat) => ({ baris: [], dilewati: 0, dirata: false, galat });
	const atas = teks.slice(0, 4000), pisah = [',', ';', '\t'].map((p) => [p, atas.split(p).length]).sort((a, b) => Number(b[1]) - Number(a[1]))[0][0];
	const semua = pecahCsv(teks, String(pisah));
	// Laporan Google diawali judul dan rentang tanggal: baris kolom dicari di 15 baris pertama
	/** @type {Record<string, number>} */ let k = {};
	const mulai = semua.slice(0, 15).findIndex((b) => {
		k = {};
		b.forEach((s, i) => { const j = rapiJudul(s); for (const [n, p] of Object.entries(KOLOM)) if (k[n] == null && p.test(j)) k[n] = i; });
		return k.nama != null && k.biaya != null;
	});
	if (mulai < 0) return gagal('Kolom nama kampanye dan biaya tidak ditemukan. Unduh laporan tingkat Kampanye dari pengelola iklan, dalam format CSV.');
	if (k.hari == null && (k.mulai == null || k.sampai == null)) return gagal('Kolom tanggal tidak ditemukan. Saat mengunduh, pilih rincian per hari supaya hasilnya akurat.');
	if (semua.length - mulai - 1 > MAKS_BARIS) return gagal(`Berkasnya lebih dari ${MAKS_BARIS.toLocaleString('id-ID')} baris. Unduh rentang tanggal yang lebih pendek.`);
	/** @type {Map<string, any>} */ const peta = new Map();
	let dilewati = 0, dirata = false;
	for (const b of semua.slice(mulai + 1)) {
		const nama = String(b[k.nama] ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
		if (!nama || /^(total|jumlah|--|results from)/i.test(nama)) continue;
		if (k.mata != null && b[k.mata]?.trim() && b[k.mata].trim().toUpperCase() !== 'IDR') return gagal(`Mata uang laporannya ${b[k.mata].trim().slice(0, 5)}. Saat ini hanya akun iklan rupiah yang didukung.`);
		const n = { biaya: bacaAngka(b[k.biaya]), tayang: k.tayang == null ? 0 : bacaAngka(b[k.tayang]), klik: bacaAngka(b[k.klikTautan ?? k.klik] ?? ''), konversi: k.konversi == null ? 0 : bacaAngka(b[k.konversi]) };
		const a = bacaTanggal(k.hari != null ? b[k.hari] : b[k.mulai]), z = k.hari != null ? a : bacaTanggal(b[k.sampai]);
		if (!a || !z || z < a || a > hariIni || Object.values(n).some((x) => !Number.isFinite(x) || x < 0) || n.biaya > 1e11) { dilewati++; continue; }
		const hari = Math.min(400, Math.round((Date.parse(z) - Date.parse(a)) / 86400000) + 1);
		if (hari > 1) dirata = true;
		const id = String(k.id == null ? '' : b[k.id] ?? '').replace(/\D/g, '').slice(0, 30);
		for (let i = 0; i < hari; i++) {
			const tanggal = new Date(Date.parse(a) + i * 86400000).toISOString().slice(0, 10), kunci = `${id || nama}\u0001${tanggal}`;
			const w = peta.get(kunci) || { nama, id, tanggal, biaya: 0, tayang: 0, klik: 0, konversi: 0 };
			for (const x of /** @type {(keyof typeof n)[]} */ (Object.keys(n))) w[x] += n[x] / hari;
			peta.set(kunci, w);
			if (peta.size > MAKS_BARIS) return gagal('Rentang laporannya terlalu panjang. Unduh paling lama 12 bulan.');
		}
	}
	if (!peta.size) return gagal('Tidak ada baris yang bisa dibaca. Periksa kolom tanggal dan biayanya.');
	return { baris: [...peta.values()].map((w) => ({ ...w, tayang: Math.round(w.tayang), klik: Math.round(w.klik), biaya: Math.round(w.biaya * 100) / 100, konversi: Math.round(w.konversi * 100) / 100 })), dilewati, dirata };
}
