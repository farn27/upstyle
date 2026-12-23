import { MEDIA, namaSumber } from '../asal.js';

/** Hitungan turunan di dashboard Analisis. Semua pembagian aman terhadap nol: hasilnya null, bukan 0 atau tak hingga. */
/** @param {number} a @param {number} b */
export const bagi = (a, b) => (b > 0 ? a / b : null);
/** Perubahan terhadap periode sebelumnya, dalam persen; null bila tidak ada pembanding. @param {number} kini @param {number} lalu */
export const perubahan = (kini, lalu) => (lalu > 0 ? Math.round(((kini - lalu) / lalu) * 100) : null);

export const angka = (/** @type {number | null | undefined} */ n, d = 0) => (n == null ? '–' : n.toLocaleString('id-ID', { maximumFractionDigits: d }));
export const rupiah = (/** @type {number | null | undefined} */ n) => (n == null ? '–' : `${Math.round(n) < 0 ? '-' : ''}Rp\u00a0${Math.abs(Math.round(n)).toLocaleString('id-ID')}`);
/** "Rp 1,25 jt" untuk kotak ringkasan dan sumbu. @param {number} n @param {boolean} [rp] */
export function ringkasAngka(n, rp = false) {
	if (n < 0) return `-${ringkasAngka(-n, rp)}`;
	const s = n >= 1e9 ? `${angka(n / 1e9, 2)} M` : n >= 1e6 ? `${angka(n / 1e6, 2)} jt` : n >= 1e4 ? `${angka(n / 1e3, 1)} rb` : angka(Math.round(n));
	return rp ? `Rp ${s}` : s;
}
export const persen = (/** @type {number | null} */ n, d = 1) => (n == null ? '–' : `${angka(n * 100, d)}%`);
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
/** "2026-03-05" → "5 Mar 2026". @param {string} t @param {boolean} [tahun] */
export const tanggal = (t, tahun = false) => { const [y, m, d] = String(t).slice(0, 10).split('-'); return `${Number(d)} ${BLN[Number(m) - 1]}${tahun ? ` ${y}` : ''}`; };
export const hariKe = (/** @type {string} */ t) => new Date(`${t}T00:00:00Z`).getUTCDay();
export const lama = (/** @type {number} */ d) => (d >= 60 ? `${Math.floor(d / 60)} menit ${Math.round(d % 60)} dtk` : `${Math.round(d)} detik`);

/** Nama asal yang dibaca pemilik usaha: "Iklan TikTok", "Google (pencarian)". @param {{ sumber: string, media: string }} a */
export function namaAsal({ sumber, media }) {
	if (sumber === 'lainnya') return 'Lainnya';
	if (media === 'langsung' || sumber === 'langsung') return 'Langsung (ketik alamat atau tautan tanpa penanda)';
	const s = namaSumber(sumber);
	if (media === 'iklan') return sumber === 'influencer' ? 'Influencer berbayar' : `Iklan ${s}`;
	if (media === 'rujukan') return `Situs ${sumber}`;
	return media === 'chat' || media === 'email' || media === 'cetak' || media === 'lain' || !MEDIA[media] ? s : `${s} (${MEDIA[media].toLowerCase()})`;
}

const JUMLAH = ['kunjungan', 'klik', 'kontak', 'pesanan', 'dibayar', 'omzet', 'biaya'];
/** Baris per kampanye → satu baris per tempat, kampanyenya di dalam. @param {any[]} asal */
export function kelompokAsal(asal) {
	/** @type {Map<string, any>} */
	const k = new Map();
	for (const a of asal) {
		const n = `${a.sumber}|${a.media}`;
		if (!k.has(n)) k.set(n, { kunci: n, sumber: a.sumber, media: a.media, nama: namaAsal(a), rinci: [], ...Object.fromEntries(JUMLAH.map((j) => [j, 0])) });
		const g = k.get(n);
		for (const j of JUMLAH) g[j] += a[j];
		if (!a.kampanye && !a.konten) continue;
		// Biaya dicatat per promo, jadi versi iklan (konten) digabung ke promonya; rincian versi ada di bawahnya
		let p = g.rinci.find((/** @type {any} */ r) => r.kampanye === a.kampanye);
		if (!p) g.rinci.push((p = { kampanye: a.kampanye, nama: a.kampanye || 'Tanpa nama promo', versi: [], ...Object.fromEntries(JUMLAH.map((j) => [j, 0])) }));
		for (const j of JUMLAH) p[j] += a[j];
		if (a.konten) p.versi.push({ ...a, nama: a.konten });
	}
	const urut = (/** @type {any} */ a, /** @type {any} */ b) => b.omzet - a.omzet || b.pesanan - a.pesanan || b.kunjungan - a.kunjungan || b.biaya - a.biaya;
	const hasil = [...k.values()].sort(urut);
	for (const g of hasil) {
		g.rinci.sort(urut);
		for (const p of g.rinci) p.versi.sort(urut);
		// Bila hanya sebagian yang punya nama promo, sisanya tetap terlihat supaya jumlahnya cocok
		if (g.rinci.length) { const s = Object.fromEntries(JUMLAH.map((j) => [j, g[j] - g.rinci.reduce((/** @type {number} */ n, /** @type {any} */ r) => n + r[j], 0)])); if (JUMLAH.some((j) => s[j] > 0.5)) { const p = g.rinci.find((/** @type {any} */ r) => !r.kampanye); if (p) for (const j of JUMLAH) p[j] += s[j]; else g.rinci.push({ kampanye: '', nama: 'Tanpa nama promo', versi: [], ...s }); } }
	}
	return hasil;
}

/** Batas data sebelum berani menyimpulkan. Di bawah ini perbedaannya bisa kebetulan. */
const CUKUP = 30;
/**
 * Kesimpulan dengan bahasa biasa. Hanya dari angka yang ada, dan diam bila datanya belum cukup.
 * @param {any} l hasil laporan() @param {string} periode mis. "30 hari terakhir" @returns {{ jenis: 'baik' | 'awas' | 'info', teks: string }[]}
 */
export function kesimpulan(l, periode) {
	const r = l.ringkas, w = /** @type {{ jenis: 'baik' | 'awas' | 'info', teks: string }[]} */ ([]);
	if (r.kunjungan < CUKUP) return r.kunjungan ? [{ jenis: 'info', teks: `Baru ada ${angka(r.kunjungan)} kunjungan. Kesimpulan muncul setelah ${CUKUP} kunjungan, supaya tidak menebak dari data yang terlalu sedikit.` }] : [];
	const asal = kelompokAsal(l.asal), iklan = asal.filter((a) => a.media === 'iklan');
	if (l.adaBiaya) for (const a of iklan) {
		if (a.biaya <= 0) continue;
		const balik = a.omzet / a.biaya;
		if (a.omzet >= a.biaya) w.push({ jenis: 'baik', teks: `${a.nama} menghasilkan ${rupiah(a.omzet)} dari biaya ${rupiah(a.biaya)}, atau ${rupiah(balik * 1000)} untuk tiap Rp 1.000 biaya iklan. Ini belum dikurangi modal barang.` });
		else if (a.kunjungan >= CUKUP) w.push({ jenis: 'awas', teks: `${a.nama} belum balik modal: biaya ${rupiah(a.biaya)}, omzet ${rupiah(a.omzet)}. Periksa sasaran iklannya atau halaman tujuannya.` });
	}
	const terbaik = asal.find((a) => a.omzet > 0);
	if (terbaik && asal.length > 1 && r.omzet > 0) w.push({ jenis: 'info', teks: `${persen(terbaik.omzet / r.omzet, 0)} omzet ${periode} datang dari ${terbaik.nama.replace(/ \(ketik.*/, '')}.` });
	const tanpaBiaya = iklan.filter((a) => a.biaya <= 0 && a.kunjungan > 0);
	if (l.adaBiaya && tanpaBiaya.length) w.push({ jenis: 'info', teks: `Biaya ${tanpaBiaya.slice(0, 3).map((a) => a.nama).join(', ')} belum diisi, jadi untung ruginya belum terlihat.` });
	const klik = r.tertarik / r.kunjungan;
	if (klik < 0.03) w.push({ jenis: 'awas', teks: `Hanya ${persen(klik)} pengunjung menekan tombol atau mengisi formulir. Coba letakkan tombol utama di layar pertama dan perjelas tawarannya.` });
	const separuh = r.g50 / r.kunjungan;
	if (separuh < 0.3 && klik < 0.1) w.push({ jenis: 'awas', teks: `${persen(1 - separuh, 0)} pengunjung pergi sebelum membaca setengah halaman. Bagian atas halaman perlu lebih cepat menjelaskan apa yang dijual.` });
	const hp = l.perangkat.find((/** @type {any} */ p) => p.perangkat === 'hp'), pc = l.perangkat.find((/** @type {any} */ p) => p.perangkat === 'komputer');
	if (hp?.kunjungan >= CUKUP && pc?.kunjungan >= CUKUP && hp.klik / hp.kunjungan < (pc.klik / pc.kunjungan) * 0.5) w.push({ jenis: 'awas', teks: `Pengunjung HP jauh lebih jarang menekan tombol (${persen(hp.klik / hp.kunjungan)}) dibanding komputer (${persen(pc.klik / pc.kunjungan)}). Periksa tampilan HP di editor.` });
	if (r.pesanan >= 5 && r.dibayar / r.pesanan < 0.5) w.push({ jenis: 'awas', teks: `${angka(r.pesanan - r.dibayar)} dari ${angka(r.pesanan)} pesanan belum lunas. Hubungi pembelinya lewat menu Pesanan Online.` });
	return w.slice(0, 5);
}
/** Angka bulat untuk ujung sumbu. @param {number} m */
export function ujungSumbu(m) {
	if (m <= 4) return 4;
	const p = 10 ** Math.floor(Math.log10(m));
	return ([1, 2, 4, 5, 8, 10].find((k) => k * p >= m) || 10) * p;
}
