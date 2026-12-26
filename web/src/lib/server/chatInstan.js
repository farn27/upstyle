/**
 * Jawaban instan TANPA model AI (0 token, < 100 ms) untuk pertanyaan fakta sederhana yang jawabannya pasti
 * dari basis data, plus "Cek kesehatan usaha" (insight otomatis). Pertanyaan yang butuh penalaran
 * ("kenapa", "saran", "bandingkan", "strategi") tetap diteruskan ke model.
 */
import { db } from '$lib/server/drizzle';
import { like, and, asc, desc, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm';
import { transaksi, products, receivables } from '$lib/server/schema';
import { kalender, kalimatTanya, periodeSebelumnya, hariPenuh, geserHari, selisihHari, namaHari, tanpaPeriode, AWAL_CATATAN } from '$lib/server/chatKonteks';
import { angkaJendela, angkaSaldoKas, proyeksiBulan, prediksiHabis, rincianAngka, grafikBatang, daftarPiutang, produkDisebut, rp } from '$lib/server/chatData';
import { miripKetik } from '$lib/server/chatNormal';
import { jawabRinci } from '$lib/server/chatRinci';
import { analisisUnit } from '$lib/server/analitik';

/** Kata yang menandakan pertanyaan butuh penalaran model, bukan sekadar angka. */
const BUTUH_AI = /\b(kenapa|mengapa|knp|analisa|analisis|analisi|saran|sarankan|rekomendasi|strategi|tips|ide|bandingkan|banding|dibanding(kan)?|perbandingan|tren|grafik|naik|turun|cara|gimana\s+cara|bagaimana\s+cara|prediksi|target|evaluasi|jelaskan|penyebab|solusi|kok|apakah\s+bagus|sehat\s+gak|wajar)\b/i;

/**
 * Kata yang boleh ada di pertanyaan sederhana. Jawaban pasti hanya keluar bila SEMUA kata dikenali: kalau
 * "pengeluaran listrik bulan ini" dijawab dengan total semua pengeluaran, angkanya salah tanpa ada tanda.
 */
const KATA_DIKENAL = new Set(
	`omzet omset omzetnya pemasukan pendapatan penjualan penghasilan pengeluaran biaya beban belanja belanjaan untung keuntungan laba
	rugi selisih profit cuan uang duit masuk keluar keluarnya masuknya dapat dapatnya habis habisnya hasil hasilnya total totalnya jumlah
	berapa berapaan apa atau tidak kah ada adakah cek lihat tolong tampilkan tunjukkan info hitung hitungkan kasih kasi beri minta mau tau tahu pengen ingin
	bisa boleh coba dong ya kak nih sih deh lah kok aja saja sudah udah semua semuanya itu ini yang di dari untuk buat ke dan pada selama
	saya aku kita kami toko usaha warung bisnis kios unit punya nya hari sekarang tadi bersih kotor min admin bang bro gan mas mbak sis bos
	halo hai hi eh oh permisi maaf makasih terima kasih thanks hehe haha wkwk wkwkwk btw sampai si nah oke ok cepat dulu jualan jual segini
	seluruh seluruhnya keseluruhan stok stoknya sisa sisanya tersisa tinggal masih harga harganya dijual jualnya persediaan produk barang menu
	terlaris paling laris laku banyak terjual dibeli favorit andalan best seller bestseller saldo kas saldonya kasnya transaksi catatan rekap ringkasan rangkum`.split(/\s+/)
);

/** Kata yang mengubah maksud pertanyaan (bukan nama barang/biaya): serahkan ke model. */
const PENGUBAH_MAKSUD =
	/^(ter[a-z]+|paling|cabang|weekend|rata.*|per|tiap.*|setiap|kategori|akun|metode|cara|pertama|kedua|ketiga|akhir|awal|setelah|sebelum.*|tanpa|selain|kecuali|dikurangi|dibagi|ditambah|persen.*|kalau|jika|bandingkan|lebih|kurang|sama|harian|mingguan|bulanan|antara|lawan|vs|versus|depan|besok|nanti|biasanya|kecil|besar.*|sedikit|tinggi|rendah|normal|wajar|bagus|jelek|orang|siapa|kapan|mana|gimana|bagaimana|kenapa|grafik|detail|rinci.*|daftar|q[1-4]|minggu|bulan|tahun|semester|kuartal|triwulan|pekan|pagi|siang|sore|malam|jam|pukul|qris|tunai|cash|transfer|gopay|ovo|dana|shopeepay|grabfood|gofood|shopeefood|online|offline|juga|sebulan|seminggu|setahun|sehari|senin|selasa|rabu|kamis|jumat|sabtu|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|.*\d.*)$/;

/**
 * Nama produk yang salah ketik di pertanyaan penjualan, stok, atau harga ("teh tarki laku berapa" → "teh tarik").
 * Pertanyaan pengeluaran dibiarkan: bahan belanja sering mirip nama produk ("bubuk" ≠ "bubur").
 * @param {any} m @param {string} t
 */
async function betulkanProduk(m, t) {
	if (!/\b(laku|terjual|kejual|penjualan|omzet|omset|stok|sisa|harga)\b/.test(t) || /\b(pengeluaran|beli|belanja|biaya|bayar)\b/.test(t)) return t;
	const asing = kataAsing(t).filter((k) => k.length >= 4 && !/\d/.test(k));
	if (!asing.length || asing.length > 6) return t;
	const daftar = await daftarProduk(m.unit ? eq(products.unitId, m.unit.id) : inArray(products.unitId, m.unitIds.length ? m.unitIds : [-1]));
	const kata = [...new Set(daftar.flatMap((/** @type {any} */ p) => String(p.nama).toLowerCase().split(/[^a-z0-9]+/)))].filter((k) => k.length >= 4);
	for (const k of asing) {
		if (kata.includes(k)) continue;
		const cocok = kata.filter((v) => miripKetik(k, v));
		if (cocok.length === 1) t = t.replace(new RegExp(`\\b${k}\\b`, 'g'), cocok[0]);
	}
	return t;
}

/** Kata pada kalimat (tanpa keterangan waktu) yang belum dikenali. @param {string} t @param {{ nama: string }[]} [produk] */
function kataAsing(t, produk = []) {
	let s = ` ${tanpaPeriode(t).replace(/[^a-z0-9]+/g, ' ')} `;
	const kataProduk = new Set(produk.flatMap((p) => p.nama.toLowerCase().split(/[^a-z0-9]+/)));
	return s.split(/\s+/).filter((k) => k && !KATA_DIKENAL.has(k) && !kataProduk.has(k));
}

const ID = (/** @type {number} */ n) => n.toLocaleString('id-ID');
const tanggalId = (/** @type {string} */ ymd) => {
	const [y, m, d] = ymd.split('-').map(Number);
	return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][m - 1]} ${y}`;
};
const metrik = (/** @type {string} */ label, /** @type {string} */ nilai, /** @type {string} */ tren = '', /** @type {string} */ warna = 'indigo') =>
	`:::metric{label:"${label}",value:"${nilai}",trend:"${tren}",color:"${warna}"}:::`;
const peringatan = (/** @type {string} */ tipe, /** @type {string} */ judul, /** @type {string} */ isi) => `:::alert{type:"${tipe}",title:"${judul}",msg:"${isi.replace(/"/g, "'")}"}:::`;
const persen = (/** @type {number} */ kini, /** @type {number} */ dulu) => (dulu > 0 ? Math.round(((kini - dulu) / dulu) * 100) : null);
const tandaPersen = (/** @type {number | null} */ p) => (p === null ? '' : `${p > 0 ? '+' : ''}${p}%`);
const CATATAN = '\n\n*⚡ Dihitung langsung dari data, tanpa AI.*';

/**
 * @typedef {{
 *   pesan: string,
 *   unit: { id: number, nama_unit: string, slug: string, modal_awal: unknown, kategori: string | null } | null,
 *   unitIds: number[],
 *   topik: string[],
 *   periode: import('$lib/server/chatKonteks').Periode[],
 *   sekarang?: Date
 * }} MasukanInstan
 * @typedef {{ reply: string, suggestions: string[], chartData?: any, intent: string }} JawabanInstan
 */

/**
 * @param {MasukanInstan} m
 * @returns {Promise<JawabanInstan | null>}
 */
export async function jawabInstan(m) {
	const t = await betulkanProduk(m, m.pesan.toLowerCase().trim());
	const kal = kalender(m.sekarang);

	if (/^(tolong\s+)?(cek\s+)?(kesehatan|kondisi)\s+(usaha|bisnis|toko|keuangan)|^(insight|briefing)\b|^ringkasan\s+(hari\s+ini|usaha|bisnis)|^(bagaimana|gimana)\s+(kondisi|keadaan)\s+(usaha|bisnis|toko)/.test(t) && !m.periode.some((p) => p.akhir !== kal.besok)) {
		return m.unit ? cekKesehatan(m.unit, kal) : null;
	}

	// "omzet minggu ini naik atau turun", "bandingkan omzet bulan lalu": jawabannya sudah memuat periode sebelumnya
	const naikTurun = /^(?:(?:tolong|coba)\s+)?(?:bandingkan\s+|perbandingan\s+)?(omzet|omset|penjualan|pemasukan|pengeluaran)\b(?!.*\b(kenapa|mengapa|dengan|sama|vs|cara|supaya|biar|agar|antara|karena)\b)/.exec(t);
	if (naikTurun && m.periode.length === 1 && /\b(naik|turun|bandingkan|perbandingan)\b/.test(t) && !kataAsing(t).filter((k) => !/^(naik|turun|bandingkan|perbandingan|atau|apa|tidak|coba|tolong)$/.test(k)).length) {
		const kondisi = m.unit ? eq(transaksi.unitId, m.unit.id) : inArray(transaksi.unitId, m.unitIds.length ? m.unitIds : [-1]);
		const keluar = naikTurun[1] === 'pengeluaran';
		return angkaPeriode(kondisi, m.periode[0], kal, { mintaMasuk: !keluar, mintaKeluar: keluar, mintaSelisih: false }, m.unit ?? null);
	}

	if (BUTUH_AI.test(t) || m.periode.length > 1) return null;
	const pendek = t.split(/\s+/).length <= 10;
	if (!kalimatTanya(t) && !pendek) return null;
	const kondisiTrx = m.unit ? eq(transaksi.unitId, m.unit.id) : inArray(transaksi.unitId, m.unitIds.length ? m.unitIds : [-1]);
	const kondisiProduk = m.unit ? eq(products.unitId, m.unit.id) : inArray(products.unitId, m.unitIds.length ? m.unitIds : [-1]);

	const asing = kataAsing(t);

	// ── Jam & hari ramai (dihitung dari transaksi penjualan yang tercatat) ──
	const RAMAI = '(ramai|sepi|sibuk|puncak|laku|laris|banyak|rame|padat)';
	if (m.unit && !/\bjam\s+\d/.test(t) && new RegExp(`\\bjam\\b.*\\b${RAMAI}\\b|\\b${RAMAI}\\b.*\\bjam\\b|\\bkapan\\b.*\\b(ramai|sepi|sibuk)\\b`).test(t)) {
		const p = produkDisebut(t, await daftarProduk(kondisiProduk), 1)[0];
		return jamRamaiInstan(p ? and(kondisiTrx, eq(transaksi.productId, p.id)) : kondisiTrx, kal, p?.nama, m.periode[0]);
	}
	const tiapHari = /\bminggu\s+(ini|lalu|kemarin)\b/.test(t) ? null : /\b(?:tiap|setiap|biasanya|rata-rata)\s+(?:(?:omzet|omset|penjualan|pemasukan|pendapatan)\s+)?(?:(?:tiap|setiap|per)\s+)?(?:hari\s+)?(senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b/.exec(t);
	if (m.unit && tiapHari && /\b(omzet|omset|penjualan|pemasukan|pendapatan)\b/.test(t)) return hariRamaiInstan(kondisiTrx, kal, tiapHari[1]);
	// "hari paling ramai bulan lalu": dengan periode, yang dicari tanggal dengan omzet tertinggi di periode itu
	if (new RegExp(`(?<!\\d\\s*)\\bhari\\s+(?:(?:apa|yang)\\s+)*(?:paling\\s+)?${RAMAI}\\b|\\bhari\\s+apa\\b.*\\b${RAMAI}\\b|\\b${RAMAI}\\b.*\\bhari\\s+apa\\b`).test(t)) {
		const p = produkDisebut(t, await daftarProduk(kondisiProduk), 1)[0];
		const kondisi = p ? and(kondisiTrx, eq(transaksi.productId, p.id)) : kondisiTrx;
		if (m.periode[0] && selisihHari(m.periode[0].mulai, m.periode[0].akhir) >= 2) {
			const j = await jawabRinci({ t: /\bsepi\b/.test(t) ? 'omzet terendah' : 'omzet tertinggi', asing: [], kondisiTrx: kondisi, kondisiProduk, unit: m.unit, unitIds: m.unitIds, periode: m.periode, kal });
			if (j) return j;
		}
		if (m.unit) return hariRamaiInstan(kondisi, kal, undefined, p?.nama);
	}
	if (m.unit && new RegExp(`\\bhari\\s+(apa|yang)\\b.*\\b${RAMAI}\\b|\\b${RAMAI}\\b.*\\bhari\\s+(apa|yang)\\b`).test(t)) {
		const p = produkDisebut(t, await daftarProduk(kondisiProduk), 1)[0];
		return hariRamaiInstan(p ? and(kondisiTrx, eq(transaksi.productId, p.id)) : kondisiTrx, kal, undefined, p?.nama);
	}

	// ── Ringkasan satu periode: "rekap minggu ini", "laporan bulan lalu", "gimana jualan kemarin" ──
	if (/^(?:(?:tolong|minta|kasih|kirim|lihat|cek|mau|buat(?:kan)?)\s+)*(?:ringkasan|rangkuman|rekap(?:an)?|laporan|(?:gimana|bagaimana)\s+(?:jualan|penjualan|kondisi|keadaan|hasil|usaha))\b/.test(t) && !asing.filter((k) => !/^(keuangan|jualan|kondisi|keadaan|usaha|hasil|bisnis|toko|rangkuman|rekap|rekapan|laporan|ringkasan|gimana|bagaimana|minta|kasih|kirim|lihat|cek|mau|buat|buatkan)$/.test(k)).length && !/\b(stok|produk|barang|piutang|utang|hutang|laba\s+rugi|neraca|pajak|karyawan)\b/.test(t)) {
		return ringkasanPeriode(kondisiTrx, kondisiProduk, m.periode[0] || { label: 'hari ini', mulai: kal.hariIni, akhir: kal.besok }, kal, m.unit ?? null);
	}

	// ── Pertanyaan rinci: hari tertinggi, rata-rata, cara bayar, daftar transaksi, margin, harga, nilai stok ──
	const rinci = await jawabRinci({ t, asing, kondisiTrx, kondisiProduk, unit: m.unit, unitIds: m.unitIds, periode: m.periode, kal });
	if (rinci) return rinci;

	// ── Piutang: siapa yang berutang, totalnya, atau utang satu orang ──
	if (m.unit && !/\b(supplier|pemasok|vendor|agen)\b|\b(utang|hutang)\s+(saya|kita|kami|usaha|toko)\b/.test(t)) {
		const soalUtang = /\b(h?utang|berutang|piutang|kasbon|bon)\b|\bbelum\s+(bayar|lunas)\b|\buang\b.*\bdi\s+orang\b|\bsudah\s+(bayar|lunas)\b.*\bbelum\b/.test(t);
		if (soalUtang) {
			const jawab = await piutangInstan(m.unit, t, kal);
			if (jawab) return jawab;
		}
	}

	// ── Stok yang perlu di-restock / hampir habis ──
	if (/\b(stok|barang|produk|bahan)\b.*\b(menipis|hampir\s+habis|mau\s+habis|akan\s+habis|segera\s+habis)\b|\b(perlu|harus)\s+(di-?)?restock\b|\brestock\s+apa\b|\bapa\s+(saja\s+)?yang\s+(perlu|harus)\s+(segera\s+)?(di-?)?(restock|dibeli|distok|belanja)\b|\b(perlu|harus|mesti)\s+(belanja|beli|stok|restock)\s+apa\b|\bapa\s+yang\s+(mau|hampir|akan)\s+habis\b|\b(stok|persediaan)\s+apa\b.*\b(menipis|habis|dibeli|kurang|sedikit)\b/.test(t)) {
		return stokPerluRestock(kondisiTrx, kondisiProduk, kal);
	}

	// ── "3 es teh manis berapa" ──
	const hitung = /\b(\d{1,3})\b/.exec(t);
	if (hitung && Number(hitung[1]) > 1 && !m.periode.length && /\bberapa\b|\bharga\b|\btotal\b/.test(t) && !/\b(laku|terjual|kejual|stok|sisa|modal|untung|laba|omzet|jual|diskon|beli\s+dari|supplier)\b/.test(t)) {
		const cocok = produkDisebut(t, await daftarProduk(kondisiProduk), 5);
		if (cocok.length === 1 && Number(cocok[0].harga) > 0 && !kataAsing(t, cocok).filter((k) => !/^(\d+|berapa|kalau|kalo|beli|harga|total|semua|duit|uang|jadi|gelas|cup|porsi|bungkus|pcs|buah|botol|harganya)$/.test(k)).length) {
			const n = Number(hitung[1]);
			return { reply: `${ID(n)} × ${cocok[0].nama} @ ${rp(cocok[0].harga)} = **${rp(n * cocok[0].harga)}** (harga jual).${CATATAN}`, suggestions: [`jual ${n} ${cocok[0].nama}`, 'Produk terlaris bulan ini'], intent: 'instan:harga' };
		}
	}

	// ── Harga jual ──
	if (/\bharga\b|\bdijual\s+berapa\b/.test(t) && !/\b(beli|modal|pokok|hpp|kalau|jadi)\b/.test(t)) {
		const cocok = produkDisebut(t, await daftarProduk(kondisiProduk));
		if (cocok.length && !kataAsing(t, cocok).length) return { reply: `${cocok.map((d) => `• **${d.nama}**: harga jual **${rp(d.harga)}**, stok ${ID(d.stok)}`).join('\n')}${CATATAN}`, suggestions: ['Produk terlaris bulan ini', 'Apa saja yang perlu di-restock?'], intent: 'instan:harga' };
	}

	// ── Stok satu produk ──
	if (/\b(stok|sisa|persediaan|tersisa)\b|\b(masih|tinggal)\s+(ada\s+)?berapa\b/.test(t)) {
		const daftar = await daftarProduk(kondisiProduk);
		const disebut = produkDisebut(t, daftar);
		// Stok hanya diketahui untuk saat ini; "stok kemarin" jangan dijawab dengan stok sekarang
		const waktuLalu = m.periode.some((p) => p.akhir !== kal.besok);
		if (disebut.length && !waktuLalu && !kataAsing(t, disebut).some((k) => PENGUBAH_MAKSUD.test(k))) {
			const pred = await prediksiHabis(kondisiTrx, disebut, kal);
			const baris = pred.map((x) => {
				const kapan = x.hari === null ? 'belum ada penjualan 14 hari terakhir' : x.stok === 0 ? '**sudah habis**' : `perkiraan habis **±${x.hari} hari lagi** (laju ${ID(x.laju)}/hari)`;
				return `• **${x.nama}**: stok **${ID(x.stok)}** (minimum ${ID(x.minStok)}) — ${kapan}${x.restock > 0 ? `, saran restock ${ID(x.restock)}` : ''}`;
			});
			return { reply: `${baris.join('\n')}${CATATAN}`, suggestions: ['Apa saja yang perlu di-restock?', 'Produk terlaris bulan ini'], intent: 'instan:stok' };
		}
	}

	// ── Penjualan satu produk: "es teh manis laku berapa kemarin" ──
	if (/\b(laku|terjual|kejual|penjualan|omzet|omset|jual)\b/.test(t) && !/\b(paling|terlaris|tidak|belum|harga|stok|untung|laba|rata-rata|rata|jam|qris|tunai|transfer)\b/.test(t)) {
		const disebut = produkDisebut(t, await daftarProduk(kondisiProduk), 5);
		const luar = disebut.length ? kataAsing(t, disebut).filter((k) => !/^(laku|terjual|kejual|jual|gelas|cup|porsi|bungkus|pcs|buah|biji|botol|yang|jumlah|banyak|produk|sudah|ada|dapat|total|berapa)$/.test(k)) : ['-'];
		if (disebut.length && !luar.length) return penjualanProduk(kondisiTrx, disebut, m.periode[0] || { label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -29), akhir: kal.besok });
	}

	// ── Produk terlaris ──
	if (/\b(terlaris|paling\s+laris|paling\s+laku|paling\s+banyak\s+(terjual|dibeli|laku)|(menu|produk)\s+(favorit|andalan)|best\s?seller|produk\s+favorit)\b/.test(t) && !asing.length && !/\btidak\b/.test(t)) {
		const p = m.periode[0] || { label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -29), akhir: kal.besok };
		return terlaris(kondisiTrx, kondisiProduk, p);
	}

	// ── Saldo kas ──
	if (/\bsaldo(\s+kas)?\b/.test(t) && !/\b(bank|rekening|piutang|hutang)\b/.test(t) && m.unit && !asing.length && !m.periode.some((p) => p.akhir !== kal.besok)) {
		const s = await angkaSaldoKas(m.unit);
		return {
			reply: `Saldo kas **${m.unit.nama_unit}** saat ini **${rp(s.saldo)}** (sama dengan kartu Saldo Kas di dasbor).\n\n${metrik('Saldo kas', rp(s.saldo), '', s.saldo >= 0 ? 'green' : 'red')}\n\nRinciannya: modal awal ${rp(s.modal)} + total pemasukan ${rp(s.masuk)} − total pengeluaran ${rp(s.keluar)}.${CATATAN}`,
			suggestions: ['Cek kesehatan usaha', 'Pengeluaran terbesar bulan ini'],
			intent: 'instan:saldo'
		};
	}

	// ── Omzet / pengeluaran / selisih untuk satu periode ──
	const mintaMasuk = /\b(omzet|omset|pemasukan|pendapatan|penjualan|penghasilan|uang\s+masuk)\b/.test(t);
	const mintaKeluar = /\b(pengeluaran|biaya|beban|belanja|uang\s+keluar)\b/.test(t);
	const mintaSelisih = /\b(untung|laba|keuntungan|selisih|profit|cuan)\b/.test(t);
	const lain = m.topik.filter((x) => !['keuangan', 'riwayat', 'kasir'].includes(x));
	if (/\b(produk|menu|item|barang|paling|terlaris|(belanja|beli)\s+apa|apa\s+saja|untuk\s+apa|dari\s+mana)\b/.test(t) || lain.length) return null;
	// Laba kotor = omzet − HPP, bukan selisih kas
	if (mintaSelisih && /\bkotor\b/.test(t)) return null;
	if ((mintaMasuk || mintaKeluar || mintaSelisih) && !asing.length && !/\b(semua|seluruh)\s+(toko|unit|usaha|bisnis)\b/.test(t)) {
		// "omzet tahun depan", "omzet semua minggu": sebutan waktu yang tidak terbaca ikut tersaring sebagai kata asing
		const p = m.periode[0] || { label: `hari ini`, mulai: kal.hariIni, akhir: kal.besok };
		return angkaPeriode(kondisiTrx, p, kal, { mintaMasuk, mintaKeluar, mintaSelisih }, m.unit ?? null);
	}

	// ── Angka untuk satu hal: "pengeluaran listrik bulan ini", "berapa kali beli gula", "omzet katering bulan lalu" ──
	const cariKeluar = mintaKeluar || /\b(beli|bayar|keluar)\b/.test(t);
	const kunci = asing.filter((k) => !/^(beli|bayar|kali|membeli|membayar|terakhir|kapan|belum)$/.test(k));
	if (!mintaSelisih && !/^(bu|ibu|pak|bapak|mas|mbak|mba|bang|kak|siapa)\b/.test(t) && (cariKeluar || mintaMasuk) && kunci.length && kunci.length <= 3 && kunci.some((k) => k.length >= 3) && kunci.every((k) => k.length >= 2 && !PENGUBAH_MAKSUD.test(k))) {
		const p = m.periode[0] || { label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -29), akhir: kal.besok };
		return angkaKataKunci(kondisiTrx, p, kunci, cariKeluar && !mintaMasuk ? 'KELUAR' : 'MASUK', m.unit?.slug ?? null);
	}
	return null;
}

// ─── Implementasi ───────────────────────────────────────────────────────────

async function daftarProduk(/** @type {any} */ kondisiProduk) {
	const rows = await db
		.select({ id: products.id, nama: products.nama, stok: products.stok, minStok: products.minStok, harga: products.hargaJual })
		.from(products)
		.where(and(kondisiProduk, isNull(products.deletedAt)))
		.orderBy(asc(products.nama))
		.limit(300);
	return rows.map((r) => ({ id: String(r.id), nama: String(r.nama || ''), stok: Number(r.stok || 0), minStok: Number(r.minStok || 0), harga: Number(r.harga || 0) }));
}

/**
 * Total dan berapa kali transaksi yang keterangannya memuat kata tertentu.
 * @param {any} kondisiTrx
 * @param {{ label: string, mulai: string, akhir: string }} p
 * @param {string[]} kunci
 * @param {'MASUK' | 'KELUAR'} jenis
 * @param {string | null} slug
 * @returns {Promise<JawabanInstan>}
 */
async function angkaKataKunci(kondisiTrx, p, kunci, jenis, slug) {
	const [r] = await db
		.select({ n: sql`COUNT(*)`, total: sql`COALESCE(SUM(${transaksi.nominal}), 0)`, akhir: sql`MAX(${transaksi.tanggal})` })
		.from(transaksi)
		.where(and(kondisiTrx, eq(transaksi.kategoriTrx, jenis), gte(transaksi.tanggal, p.mulai + ' 00:00:00'), lt(transaksi.tanggal, p.akhir + ' 00:00:00'), ...kunci.map((k) => like(transaksi.keterangan, `%${k}%`))));
	const nama = jenis === 'KELUAR' ? 'Pengeluaran' : 'Pemasukan';
	const kata = kunci.join(' ');
	const n = Number(r?.n || 0);
	const label = p.label.replace(/\s*\(.*\)$/, '');
	const tautan = slug ? `\n\n[Riwayat Transaksi](/finance/${slug}/history)` : '';
	return {
		reply: n
			? `${nama} dengan keterangan "${kata}" ${label}: **${rp(r.total)}** dari **${ID(n)} transaksi**, terakhir ${tanggalId(String(r.akhir).slice(0, 10))}.\n\nDicari dari keterangan transaksi, jadi yang ditulis dengan nama lain tidak ikut terhitung.${tautan}${CATATAN}`
			: `Tidak ada ${nama.toLowerCase()} dengan keterangan "${kata}" ${label} (${tanggalId(p.mulai)} – ${tanggalId(geserHari(p.akhir, -1))}). Mungkin dicatat dengan nama lain; cek di Riwayat Transaksi.${tautan}${CATATAN}`,
		suggestions: ['Pengeluaran terbesar bulan ini', 'Omzet bulan ini'],
		intent: 'instan:katakunci'
	};
}

const dua = (/** @type {number} */ n) => String(n).padStart(2, '0');

/**
 * Jam tersibuk 30 hari terakhir, dari jam pencatatan penjualan.
 * @param {any} kondisiTrx
 * @param {ReturnType<typeof kalender>} kal
 * @param {string} [produk]  hanya untuk produk ini
 * @param {{ label: string, mulai: string, akhir: string }} [diminta]  periode yang disebut penanya
 * @returns {Promise<JawabanInstan>}
 */
async function jamRamaiInstan(kondisiTrx, kal, produk, diminta) {
	const p = diminta || { label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -29), akhir: kal.besok };
	const label = p.label.replace(/\s*\(.*\)$/, '');
	const jam = sql`HOUR(${transaksi.tanggal})`;
	const rows = await db
		.select({ jam, n: sql`COUNT(*)`, total: sql`SUM(${transaksi.nominal})` })
		.from(transaksi)
		.where(and(kondisiTrx, eq(transaksi.kategoriTrx, 'MASUK'), gte(transaksi.tanggal, p.mulai + ' 00:00:00'), lt(transaksi.tanggal, p.akhir + ' 00:00:00')))
		.groupBy(jam);
	const data = rows.map((r) => ({ jam: Number(r.jam), n: Number(r.n), total: Number(r.total) }));
	const jumlah = data.reduce((a, r) => a + r.n, 0);
	if (jumlah < (diminta ? 3 : 20)) return { reply: `Datanya belum cukup kak: baru ${ID(jumlah)} penjualan tercatat ${diminta ? label : 'dalam 30 hari terakhir'}. Catat penjualan saat terjadi (lewat Kasir atau chat), nanti jam ramainya kelihatan.${CATATAN}`, suggestions: ['Produk terlaris bulan ini', 'Omzet hari ini'], intent: 'instan:jam' };
	const urut = [...data].sort((a, b) => b.n - a.n);
	const baris = urut.slice(0, 3).map((r, i) => `${i + 1}. **${dua(r.jam)}.00–${dua((r.jam + 1) % 24)}.00** — ${ID(r.n)} penjualan (${rp(r.total)})`);
	const sepi = urut[urut.length - 1];
	const deret = [...data].sort((a, b) => a.jam - b.jam);
	return {
		reply: `Jam ramai${produk ? ` **${produk}**` : ''} ${label}:\n\n${baris.join('\n')}${data.length > 3 ? `\n\nJam buka paling sepi: ${dua(sepi.jam)}.00–${dua((sepi.jam + 1) % 24)}.00 (${ID(sepi.n)} penjualan).` : ''}\n\nDihitung dari jam penjualan **dicatat**. Kalau penjualan dicatat sekaligus malam hari, hasilnya mengikuti jam pencatatan.${CATATAN}`,
		chartData: grafikBatang(deret.map((r) => `${dua(r.jam)}.00`), [{ label: 'Penjualan', data: deret.map((r) => r.n) }]),
		suggestions: ['Hari apa yang paling ramai?', 'Produk terlaris bulan ini'],
		intent: 'instan:jam'
	};
}

/**
 * Rata-rata omzet per nama hari, 8 minggu terakhir (hari ini belum selesai, jadi tidak dihitung).
 * @param {any} kondisiTrx
 * @param {ReturnType<typeof kalender>} kal
 * @param {string} [diminta]  nama hari yang ditanyakan ("omzet tiap senin")
 * @param {string} [produk]  hanya untuk produk ini
 * @returns {Promise<JawabanInstan>}
 */
async function hariRamaiInstan(kondisiTrx, kal, diminta, produk) {
	const hari = sql`DATE(${transaksi.tanggal})`;
	const rows = await db
		.select({ hari, total: sql`SUM(${transaksi.nominal})` })
		.from(transaksi)
		.where(and(kondisiTrx, eq(transaksi.kategoriTrx, 'MASUK'), gte(transaksi.tanggal, geserHari(kal.hariIni, -56) + ' 00:00:00'), lt(transaksi.tanggal, kal.hariIni + ' 00:00:00')))
		.groupBy(hari);
	/** @type {{ total: number, n: number }[]} */
	const per = Array.from({ length: 7 }, () => ({ total: 0, n: 0 }));
	for (const r of rows) {
		const i = new Date(`${String(r.hari).slice(0, 10)}T00:00:00Z`).getUTCDay();
		per[i].total += Number(r.total);
		per[i].n += 1;
	}
	const ada = per.map((x, i) => ({ nama: namaHari(i), i, rata: x.n ? x.total / x.n : 0, n: x.n })).filter((x) => x.n >= 2);
	if (ada.length < 3) return { reply: `Datanya belum cukup kak: penjualan baru tercatat di ${rows.length} hari dalam 8 minggu terakhir. Perlu sekitar 2–3 minggu catatan supaya hari ramainya terlihat.${CATATAN}`, suggestions: ['Omzet minggu ini', 'Produk terlaris bulan ini'], intent: 'instan:hari' };
	const urut = [...ada].sort((a, b) => b.rata - a.rata);
	const satu = diminta ? ada.find((x) => x.nama.toLowerCase() === diminta) : null;
	const deret = [...ada].sort((a, b) => ((a.i + 6) % 7) - ((b.i + 6) % 7));
	return {
		reply: `${satu ? `Rata-rata omzet hari ${satu.nama}: **${rp(satu.rata)}** (dari ${satu.n} hari ${satu.nama}).\n\n` : ''}Hari paling ramai${produk ? ` untuk ${produk}` : ''}: **${urut[0].nama}**, rata-rata ${rp(urut[0].rata)} per hari.\nHari paling sepi: **${urut[urut.length - 1].nama}**, rata-rata ${rp(urut[urut.length - 1].rata)} per hari.\n\nDihitung dari 8 minggu terakhir, hanya hari yang ada penjualannya.${CATATAN}`,
		chartData: grafikBatang(deret.map((x) => x.nama), [{ label: 'Rata-rata omzet', data: deret.map((x) => x.rata) }]),
		suggestions: ['Jam berapa paling ramai?', 'Tips menaikkan omzet di hari sepi'],
		intent: 'instan:hari'
	};
}

/**
 * Omzet, pengeluaran, selisih, jumlah transaksi, lalu produk terlaris dan pengeluaran terbesar satu periode.
 * @param {any} kondisiTrx
 * @param {any} kondisiProduk
 * @param {{ label: string, mulai: string, akhir: string }} p
 * @param {ReturnType<typeof kalender>} kal
 * @param {MasukanInstan['unit'] | null} unit
 * @returns {Promise<JawabanInstan>}
 */
async function ringkasanPeriode(kondisiTrx, kondisiProduk, p, kal, unit) {
	const [angka, laku, keluar] = await Promise.all([
		angkaPeriode(kondisiTrx, p, kal, { mintaMasuk: true, mintaKeluar: true, mintaSelisih: true }, unit),
		terlaris(kondisiTrx, kondisiProduk, p),
		rincianAngka(kondisiTrx, p, 'KELUAR', 3)
	]);
	const tambahan = [];
	const baris = laku.reply.split('\n').filter((x) => /^\d\. /.test(x)).slice(0, 3);
	if (baris.length) tambahan.push(`Produk terlaris:\n${baris.join('\n')}`);
	if (keluar.length) tambahan.push(`Pengeluaran terbesar:\n${keluar.map((x, i) => `${i + 1}. **${x.ket.toLowerCase().replace(/^./, (c) => c.toUpperCase())}** — ${rp(x.total)}`).join('\n')}`);
	return { ...angka, reply: tambahan.length ? angka.reply.replace(CATATAN, '') + `\n\n${tambahan.join('\n\n')}${CATATAN}` : angka.reply, intent: 'instan:ringkasan' };
}

/**
 * Siapa yang masih berutang, total piutang, atau sisa utang satu pelanggan.
 * @param {NonNullable<MasukanInstan['unit']>} unit
 * @param {string} t
 * @param {ReturnType<typeof kalender>} kal
 * @returns {Promise<JawabanInstan | null>}  null = bukan soal piutang pelanggan (diteruskan ke model)
 */
async function piutangInstan(unit, t, kal) {
	const semua = await daftarPiutang(unit.id);
	const umum = new Set(['bu', 'ibu', 'pak', 'bapak', 'mas', 'mbak', 'bang', 'kak', 'toko', 'warung']);
	const orang = semua.filter((p) => p.nama.toLowerCase().split(/[^a-z0-9]+/).some((k) => k.length >= 3 && !umum.has(k) && new RegExp(`\\b${k}\\b`).test(t)));
	const tanyaUmum = /\b(siapa|daftar|piutang|pelanggan|orang)\b/.test(t);
	if (!orang.length && !tanyaUmum) return null;
	const lewat = /\b(jatuh\s+tempo|telat|terlambat|nunggak|menunggak)\b/.test(t);
	const dipakai = (orang.length ? orang : semua).filter((p) => !lewat || String(p.jt).slice(0, 10) < kal.hariIni);
	const tautan = `\n\n[Piutang](/finance/${unit.slug}/piutang)`;
	const suggestions = ['Omzet bulan ini', 'Berapa saldo kas sekarang?'];
	if (!dipakai.length) return { reply: `Tidak ada piutang yang ${lewat ? 'lewat jatuh tempo' : 'belum lunas'} kak 👍 Kalau ada yang berutang tetapi belum tercatat, tambahkan di halaman Piutang.${tautan}${CATATAN}`, suggestions, intent: 'instan:piutang' };
	/** @type {Map<string, { sisa: number, n: number, lewat: boolean }>} */
	const per = new Map();
	for (const p of dipakai) {
		const x = per.get(p.nama) || { sisa: 0, n: 0, lewat: false };
		x.sisa += p.sisa;
		x.n += 1;
		if (String(p.jt).slice(0, 10) < kal.hariIni) x.lewat = true;
		per.set(p.nama, x);
	}
	const total = dipakai.reduce((a, p) => a + p.sisa, 0);
	const baris = [...per].sort((a, b) => b[1].sisa - a[1].sisa).slice(0, 10).map(([nama, x], i) => `${i + 1}. **${nama}** — sisa **${rp(x.sisa)}**${x.n > 1 ? ` (${x.n} tagihan)` : ''}${x.lewat ? ', sudah lewat jatuh tempo' : ''}`);
	return {
		reply: `${orang.length ? 'Sisa utangnya' : `Total piutang yang ${lewat ? 'lewat jatuh tempo' : 'belum lunas'} **${rp(total)}** dari ${ID(per.size)} pelanggan`}:\n\n${baris.join('\n')}${per.size > 10 ? `\n…dan ${per.size - 10} pelanggan lain.` : ''}\n\nAngka sudah dikurangi cicilan yang tercatat.${tautan}${CATATAN}`,
		suggestions,
		intent: 'instan:piutang'
	};
}

/**
 * @param {any} kondisiTrx
 * @param {{ label: string, mulai: string, akhir: string }} p
 * @param {ReturnType<typeof kalender>} kal
 * @param {{ mintaMasuk: boolean, mintaKeluar: boolean, mintaSelisih: boolean }} minta
 * @param {MasukanInstan['unit']} unit
 * @returns {Promise<JawabanInstan>}
 */
async function angkaPeriode(kondisiTrx, p, kal, minta, unit) {
	const slug = unit?.slug ?? null;
	// Pembanding adil: periode berjalan dipotong s/d kemarin, lalu dibanding periode yang sama sebelumnya
	const penuh = hariPenuh(p, kal);
	const pembanding = penuh ? periodeSebelumnya(penuh, kal) : null;
	const tujuhHari = { label: '7 hari sebelumnya', mulai: geserHari(kal.hariIni, -7), akhir: kal.hariIni };
	/** @type {{ label: string, mulai: string, akhir: string }[]} */
	const jendela = [p];
	if (penuh && pembanding) jendela.push(penuh, pembanding);
	if (p.mulai === kal.hariIni) jendela.push(tujuhHari);
	const hasil = await angkaJendela(kondisiTrx, jendela);
	const kini = hasil[0];
	const kiniPenuh = penuh && pembanding ? hasil[1] : null;
	const lalu = penuh && pembanding ? hasil[2] : null;
	const rata = p.mulai === kal.hariIni ? hasil[hasil.length - 1] : null;
	const semua = !minta.mintaMasuk && !minta.mintaKeluar && minta.mintaSelisih;
	const selisih = kini.masuk - kini.keluar;
	const label = p.label.replace(/\s*\(.*\)$/, '');
	// Label yang sudah memuat tanggal ("tanggal 11 Nov 2026") tidak perlu rentang lagi
	const rentang = p.mulai === AWAL_CATATAN ? '' : /\b20\d{2}\b/.test(label) && selisihHari(p.mulai, p.akhir) === 1 ? '' : selisihHari(p.mulai, p.akhir) > 1 ? ` (${tanggalId(p.mulai)} – ${tanggalId(geserHari(p.akhir, -1))})` : ` (${tanggalId(p.mulai)})`;

	/** @type {string[]} */
	const kalimat = [];
	if (minta.mintaMasuk) kalimat.push(`omzet ${label} **${rp(kini.masuk)}**`);
	if (minta.mintaKeluar) kalimat.push(`pengeluaran **${rp(kini.keluar)}**`);
	if (minta.mintaSelisih || semua) kalimat.push(`selisih pemasukan − pengeluaran **${rp(selisih)}**`);
	let jawab = `${kalimat.join(', ').replace(/^./, (c) => c.toUpperCase())}${rentang}, dari ${ID(kini.n)} transaksi.`;
	if (kini.n === 0) jawab = `Belum ada transaksi tercatat ${label}${rentang}.`;

	const w = [];
	if (minta.mintaMasuk || semua) w.push(metrik('Pemasukan', rp(kini.masuk), kiniPenuh && lalu ? tandaPersen(persen(kiniPenuh.masuk, lalu.masuk)) : '', 'green'));
	if (minta.mintaKeluar || semua) w.push(metrik('Pengeluaran', rp(kini.keluar), kiniPenuh && lalu ? tandaPersen(persen(kiniPenuh.keluar, lalu.keluar)) : '', 'red'));
	if (minta.mintaSelisih) w.push(metrik('Selisih', rp(selisih), '', selisih >= 0 ? 'indigo' : 'red'));

	/** @type {string[]} */
	const tambahan = [];
	if (kiniPenuh && lalu && (kiniPenuh.n > 0 || lalu.n > 0)) {
		const s = kiniPenuh.akhir !== kini.akhir ? ' (hari penuh s/d kemarin)' : '';
		tambahan.push(`Perbandingan${s}: pemasukan ${rp(kiniPenuh.masuk)} vs ${rp(lalu.masuk)} pada ${lalu.label}; pengeluaran ${rp(kiniPenuh.keluar)} vs ${rp(lalu.keluar)}.`);
	}
	if (rata && p.mulai === kal.hariIni) tambahan.push(`Rata-rata harian 7 hari sebelumnya: pemasukan ${rp(rata.masuk / 7)}, pengeluaran ${rp(rata.keluar / 7)}.`);
	if (p.mulai === kal.awalBulan && p.akhir === kal.besok && kini.n > 0) {
		// Perkiraan dari mesin analisis (ensemble, pola hari) — sama dengan dasbor; cadangan: laju linier
		/** @type {any} */
		let mesin = null;
		if (unit) {
			try {
				mesin = await analisisUnit(unit);
			} catch {
				/* cadangan di bawah */
			}
		}
		const ab = mesin?.prediksi?.akhirBulan;
		if (ab && ab.nilai > 0) tambahan.push(`Perkiraan akhir bulan (${mesin.prediksi.metode}): pemasukan ±${rp(ab.nilai)} (kisaran ${rp(ab.bawah)} – ${rp(ab.atas)}), pengeluaran ±${rp(mesin.prediksi.pengeluaranAkhirBulan)}.`);
		else {
			const pr = proyeksiBulan(kini, kal);
			tambahan.push(`Proyeksi akhir bulan dengan laju sekarang: pemasukan ±${rp(pr.masuk)}, pengeluaran ±${rp(pr.keluar)}.`);
		}
	}
	if (minta.mintaSelisih) tambahan.push(`Selisih ini arus kas, belum laba bersih — laba rugi lengkap ada di Laporan Keuangan.`);
	const tautan = slug ? `\n\n[Riwayat Transaksi](/finance/${slug}/history)` : '';
	return {
		reply: `${jawab}\n\n${w.join('\n')}${tambahan.length ? `\n\n${tambahan.join(' ')}` : ''}${tautan}${CATATAN}`,
		suggestions: ['Kenapa bisa begitu?', 'Pengeluaran terbesar bulan ini', 'Cek kesehatan usaha'],
		intent: 'instan:keuangan'
	};
}

/**
 * @param {any} kondisiTrx
 * @param {any} kondisiProduk
 * @param {ReturnType<typeof kalender>} kal
 * @returns {Promise<JawabanInstan>}
 */
async function stokPerluRestock(kondisiTrx, kondisiProduk, kal) {
	const daftar = await daftarProduk(kondisiProduk);
	if (!daftar.length) return { reply: 'Belum ada produk di unit ini kak.', suggestions: ['Cara menambah produk'], intent: 'instan:stok' };
	const pred = await prediksiHabis(kondisiTrx, daftar, kal);
	const perlu = pred.filter((x) => x.stok <= x.minStok || (x.hari !== null && x.hari <= 7));
	if (!perlu.length) {
		return { reply: `Aman kak 👍 Tidak ada produk yang di bawah stok minimum atau diperkirakan habis dalam 7 hari.${CATATAN}`, suggestions: ['Produk terlaris bulan ini'], intent: 'instan:stok' };
	}
	const baris = perlu.slice(0, 10).map((x, i) => {
		const kapan = x.stok === 0 ? '**habis**' : x.hari === null ? 'tidak ada penjualan 14 hari terakhir' : `±${x.hari} hari lagi`;
		return `${i + 1}. **${x.nama}** — stok ${ID(x.stok)}/${ID(x.minStok)}, ${kapan}${x.restock > 0 ? `, restock **${ID(x.restock)}**` : ''}`;
	});
	return {
		reply: `Ada **${perlu.length} produk** yang perlu diperhatikan:\n\n${baris.join('\n')}\n\nJumlah restock = kebutuhan 14 hari dengan laju jual 14 hari terakhir + stok minimum.${CATATAN}`,
		suggestions: ['Produk terlaris bulan ini', 'Cek kesehatan usaha'],
		intent: 'instan:stok'
	};
}

/**
 * @param {any} kondisiTrx
 * @param {any} kondisiProduk
 * @param {{ label: string, mulai: string, akhir: string }} p
 * @returns {Promise<JawabanInstan>}
 */
async function terlaris(kondisiTrx, kondisiProduk, p) {
	const rows = await db
		.select({ nama: products.nama, qty: sql`SUM(COALESCE(${transaksi.qty}, 1))`, total: sql`SUM(${transaksi.nominal})` })
		.from(transaksi)
		.innerJoin(products, and(eq(products.id, transaksi.productId), kondisiProduk))
		.where(and(kondisiTrx, eq(transaksi.kategoriTrx, 'MASUK'), gte(transaksi.tanggal, p.mulai + ' 00:00:00'), lt(transaksi.tanggal, p.akhir + ' 00:00:00')))
		.groupBy(transaksi.productId, products.nama)
		.orderBy(desc(sql`SUM(COALESCE(${transaksi.qty}, 1))`))
		.limit(5);
	const label = p.label.replace(/\s*\(.*\)$/, '');
	if (!rows.length) return { reply: `Belum ada penjualan produk tercatat ${label} kak. Penjualan lewat Kasir atau "jual 2 [produk]" di chat akan terhitung di sini.${CATATAN}`, suggestions: ['Stok yang hampir habis'], intent: 'instan:produk' };
	const baris = rows.map((r, i) => `${i + 1}. **${r.nama}** — ${ID(Number(r.qty))} terjual (${rp(r.total)})`);
	return {
		reply: `Produk terlaris ${label}:\n\n${baris.join('\n')}${CATATAN}`,
		chartData: grafikBatang(rows.map((r) => String(r.nama).slice(0, 18)), [{ label: 'Terjual', data: rows.map((r) => Number(r.qty)) }]),
		suggestions: ['Kenapa produk lain kurang laku?', 'Apa saja yang perlu di-restock?'],
		intent: 'instan:produk'
	};
}

/**
 * Jumlah terjual dan omzet produk yang disebut.
 * @param {any} kondisiTrx
 * @param {{ id: any, nama: string }[]} daftar
 * @param {{ label: string, mulai: string, akhir: string }} p
 * @returns {Promise<JawabanInstan>}
 */
async function penjualanProduk(kondisiTrx, daftar, p) {
	const rows = await db
		.select({ id: transaksi.productId, qty: sql`SUM(COALESCE(${transaksi.qty}, 1))`, total: sql`SUM(${transaksi.nominal})`, n: sql`COUNT(*)` })
		.from(transaksi)
		.where(and(kondisiTrx, eq(transaksi.kategoriTrx, 'MASUK'), inArray(transaksi.productId, daftar.map((d) => d.id)), gte(transaksi.tanggal, p.mulai + ' 00:00:00'), lt(transaksi.tanggal, p.akhir + ' 00:00:00')))
		.groupBy(transaksi.productId);
	const peta = new Map(rows.map((r) => [String(r.id), r]));
	const label = p.label.replace(/\s*\(.*\)$/, '');
	const baris = daftar.map((d) => {
		const r = peta.get(String(d.id));
		return r ? `**${d.nama}** ${label}: terjual **${ID(Number(r.qty))}**, omzet **${rp(Number(r.total))}** dari ${ID(Number(r.n))} transaksi.` : `**${d.nama}** ${label}: belum ada penjualan yang tercatat.`;
	});
	return {
		reply: `${baris.length > 1 ? baris.map((b) => `• ${b}`).join('\n') : baris[0]}\n\nDihitung dari penjualan yang dicatat dengan nama produknya.${CATATAN}`,
		suggestions: ['Produk terlaris bulan ini', 'Apa saja yang perlu di-restock?'],
		intent: 'instan:produk'
	};
}

/**
 * Cek kesehatan usaha: angka utama + peringatan otomatis + grafik 14 hari. Tanpa AI.
 * @param {NonNullable<MasukanInstan['unit']>} unit
 * @param {ReturnType<typeof kalender>} kal
 * @returns {Promise<JawabanInstan>}
 */
async function cekKesehatan(unit, kal) {
	const kondisiTrx = eq(transaksi.unitId, unit.id);
	const bulanIni = { label: 'bulan ini', mulai: kal.awalBulan, akhir: kal.besok };
	// Tren bulan ini dihitung dari hari penuh (s/d kemarin) agar dini hari tidak terlihat "turun"
	const bulanPenuh = hariPenuh(bulanIni, kal) || bulanIni;
	const pembanding = /** @type {{ label: string, mulai: string, akhir: string }} */ (periodeSebelumnya(bulanPenuh, kal));
	const mulai14 = geserHari(kal.hariIni, -13);
	const hariExpr = sql`DATE(${transaksi.tanggal})`;

	const [angka, saldo, harian, daftar, piutang, keluarNaik] = await Promise.all([
		angkaJendela(kondisiTrx, [
			{ label: 'hari ini', mulai: kal.hariIni, akhir: kal.besok },
			{ label: '7 hari sebelumnya', mulai: geserHari(kal.hariIni, -7), akhir: kal.hariIni },
			bulanIni,
			pembanding,
			bulanPenuh
		]),
		angkaSaldoKas(unit),
		db
			.select({ hari: hariExpr, masuk: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`, keluar: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)` })
			.from(transaksi)
			.where(and(kondisiTrx, gte(transaksi.tanggal, mulai14 + ' 00:00:00')))
			.groupBy(hariExpr),
		daftarProduk(eq(products.unitId, unit.id)),
		db
			.select({ n: sql`COUNT(*)`, total: sql`COALESCE(SUM(${receivables.nominal} - COALESCE(${receivables.sudahDibayar}, 0)), 0)` })
			.from(receivables)
			.where(and(eq(receivables.unitId, unit.id), inArray(receivables.status, ['BELUM_BAYAR', 'SEBAGIAN']), sql`${receivables.jatuhTempo} < ${kal.hariIni}`)),
		rincianAngka(kondisiTrx, bulanIni, 'KELUAR', 1)
	]);
	const [hIni, tujuh, bIni, bLalu, bPenuh] = angka;
	const pred = await prediksiHabis(kondisiTrx, daftar, kal);
	const pr = proyeksiBulan(bIni, kal);

	/** @type {string[]} */
	const masalah = [];
	/** @type {string[]} */
	const bagus = [];
	const naikMasuk = persen(bPenuh.masuk, bLalu.masuk);
	const naikKeluar = persen(bPenuh.keluar, bLalu.keluar);
	if (naikMasuk !== null && naikMasuk >= 10) bagus.push(`Omzet bulan ini naik ${naikMasuk}% dibanding periode yang sama bulan lalu.`);
	if (naikMasuk !== null && naikMasuk <= -15) masalah.push(peringatan('warning', 'Omzet turun', `Omzet bulan ini ${naikMasuk}% dibanding periode yang sama bulan lalu (${rp(bPenuh.masuk)} vs ${rp(bLalu.masuk)}, hari penuh).`));
	if (naikKeluar !== null && naikKeluar >= 30 && bIni.keluar > 0) masalah.push(peringatan('warning', 'Pengeluaran naik', `Pengeluaran bulan ini +${naikKeluar}% dibanding periode yang sama bulan lalu. Terbesar: ${keluarNaik[0] ? `${keluarNaik[0].ket.slice(0, 30)} ${rp(keluarNaik[0].total)}` : '-'}.`));
	if (bIni.masuk > 0 && bIni.keluar / bIni.masuk >= 0.8) masalah.push(peringatan('error', 'Margin tipis', `Pengeluaran sudah ${Math.round((bIni.keluar / bIni.masuk) * 100)}% dari pemasukan bulan ini.`));
	else if (bIni.masuk > 0 && bIni.keluar / bIni.masuk <= 0.5) bagus.push(`Pengeluaran hanya ${Math.round((bIni.keluar / bIni.masuk) * 100)}% dari pemasukan bulan ini.`);
	if (saldo.saldo < 0) masalah.push(peringatan('error', 'Saldo kas minus', `Saldo kas ${rp(saldo.saldo)}. Periksa transaksi atau tambahkan modal.`));
	const habis = pred.filter((x) => x.stok === 0 || (x.hari !== null && x.hari <= 3));
	if (habis.length) masalah.push(peringatan('warning', 'Stok segera habis', habis.slice(0, 5).map((x) => `${x.nama} (${x.stok === 0 ? 'habis' : `±${x.hari} hari`})`).join(', ')));
	const pi = piutang[0];
	if (Number(pi?.n || 0) > 0) masalah.push(peringatan('warning', 'Piutang lewat jatuh tempo', `${Number(pi.n)} tagihan, total ${rp(pi.total)}. Segera tagih pelanggan.`));
	if (hIni.n === 0 && Number(kal.jam.slice(0, 2)) >= 12) masalah.push(peringatan('info', 'Belum ada transaksi hari ini', 'Sudah lewat tengah hari. Pastikan penjualan sudah dicatat di Kasir atau chat.'));
	if (hIni.n > 0 && tujuh.masuk > 0 && hIni.masuk >= (tujuh.masuk / 7) * 1.2) bagus.push(`Omzet hari ini sudah di atas rata-rata harian minggu lalu.`);

	const status = masalah.some((x) => x.includes('type:"error"')) ? '🔴 Perlu perhatian' : masalah.length ? '🟡 Ada yang perlu dicek' : '🟢 Sehat';
	const metrikBaris = [
		metrik('Omzet hari ini', rp(hIni.masuk), tujuh.masuk > 0 ? `rata² ${rp(tujuh.masuk / 7)}/hari` : '', 'green'),
		metrik('Omzet bulan ini', rp(bIni.masuk), tandaPersen(naikMasuk), 'green'),
		metrik('Pengeluaran bulan ini', rp(bIni.keluar), tandaPersen(naikKeluar), 'red'),
		metrik('Saldo kas', rp(saldo.saldo), '', saldo.saldo >= 0 ? 'indigo' : 'red')
	];

	// Grafik 14 hari (hari tanpa transaksi = 0)
	const peta = new Map(harian.map((h) => [String(h.hari).slice(0, 10), h]));
	const hari = Array.from({ length: 14 }, (_, i) => geserHari(mulai14, i));
	const grafik = grafikBatang(
		hari.map((d) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`),
		[
			{ label: 'Pemasukan', data: hari.map((d) => Number(peta.get(d)?.masuk || 0)), warna: '#10b981' },
			{ label: 'Pengeluaran', data: hari.map((d) => Number(peta.get(d)?.keluar || 0)), warna: '#f43f5e' }
		],
		'line'
	);

	// Skor & perkiraan dari mesin analisis yang sama dengan dasbor (cache per sidik data)
	/** @type {any} */
	let mesin = null;
	try {
		mesin = await analisisUnit(unit);
	} catch {
		/* pelengkap; abaikan bila gagal */
	}
	const ab = mesin?.prediksi?.akhirBulan;
	// Status mengikuti skor mesin analisis (sama dengan dasbor); temuan di bawah tetap ditampilkan
	const nilaiMesin = mesin?.kesehatan?.komponen?.length ? mesin.kesehatan.nilai : null;
	const statusAkhir = nilaiMesin ? ({ A: '🟢 Sehat', B: '🟢 Cukup sehat', C: '🟡 Perlu dicek', D: '🔴 Perlu perhatian' }[/** @type {'A'|'B'|'C'|'D'} */ (nilaiMesin)] || status) : status;
	const reply = [
		`**Kesehatan ${unit.nama_unit}: ${statusAkhir}${mesin?.kesehatan ? ` · skor ${mesin.kesehatan.skor}/100 (${mesin.kesehatan.nilai})` : ''}**`,
		metrikBaris.join('\n'),
		ab && ab.nilai > 0
			? `📈 Perkiraan omzet akhir bulan (${mesin.prediksi.metode}): ±${rp(ab.nilai)} (kisaran ${rp(ab.bawah)} – ${rp(ab.atas)}).`
			: kal.d < pr.totalHari && bIni.n > 0 ? `📈 Proyeksi akhir bulan: pemasukan ±${rp(pr.masuk)}, pengeluaran ±${rp(pr.keluar)}, selisih ±${rp(pr.masuk - pr.keluar)}.` : '',
		mesin?.kesehatan?.komponen?.filter((/** @type {any} */ c) => c.skor < 50).map((/** @type {any} */ c) => `• ${c.nama}: ${c.alasan}`).join('\n') || '',
		masalah.length ? masalah.join('\n') : '',
		bagus.length ? `✅ ${bagus.join(' ')}` : '',
		`[Dasbor](/finance/${unit.slug}) [Laporan Keuangan](/finance/${unit.slug}/laporan)`
	]
		.filter(Boolean)
		.join('\n\n');
	return {
		reply: reply + CATATAN,
		chartData: grafik,
		suggestions: masalah.length ? ['Apa yang harus saya lakukan dulu?', 'Apa saja yang perlu di-restock?', 'Pengeluaran terbesar bulan ini'] : ['Tips menaikkan omzet', 'Produk terlaris bulan ini'],
		intent: 'instan:kesehatan'
	};
}
