/**
 * Jawaban instan TANPA model AI (0 token, < 100 ms) untuk pertanyaan fakta sederhana yang jawabannya pasti
 * dari basis data, plus "Cek kesehatan usaha" (insight otomatis). Pertanyaan yang butuh penalaran
 * ("kenapa", "saran", "bandingkan", "strategi") tetap diteruskan ke model.
 */
import { db } from '$lib/server/drizzle';
import { and, asc, desc, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm';
import { transaksi, products, receivables } from '$lib/server/schema';
import { kalender, kalimatTanya, periodeSebelumnya, hariPenuh, geserHari, selisihHari, namaHari, AWAL_CATATAN } from '$lib/server/chatKonteks';
import { angkaJendela, angkaSaldoKas, proyeksiBulan, prediksiHabis, rincianAngka, grafikBatang, daftarPiutang, produkDisebut, rp } from '$lib/server/chatData';
import { analisisUnit } from '$lib/server/analitik';

/** Kata yang menandakan pertanyaan butuh penalaran model, bukan sekadar angka. */
const BUTUH_AI = /\b(kenapa|mengapa|knp|analisa|analisis|analisi|saran|sarankan|rekomendasi|strategi|tips|ide|bandingkan|banding|dibanding(kan)?|perbandingan|tren|grafik|naik|turun|cara|gimana\s+cara|bagaimana\s+cara|prediksi|target|evaluasi|jelaskan|penyebab|solusi|kok|apakah\s+bagus|sehat\s+gak|wajar)\b/i;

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
	const t = m.pesan.toLowerCase().trim();
	const kal = kalender(m.sekarang);

	if (/^(tolong\s+)?(cek\s+)?(kesehatan|kondisi)\s+(usaha|bisnis|toko|keuangan)|^(insight|briefing)\b|^ringkasan\s+(hari\s+ini|usaha|bisnis)|^(bagaimana|gimana)\s+(kondisi|keadaan)\s+(usaha|bisnis|toko)/.test(t)) {
		return m.unit ? cekKesehatan(m.unit, kal) : null;
	}

	if (BUTUH_AI.test(t) || m.periode.length > 1) return null;
	const pendek = t.split(/\s+/).length <= 7;
	if (!kalimatTanya(t) && !pendek) return null;
	const kondisiTrx = m.unit ? eq(transaksi.unitId, m.unit.id) : inArray(transaksi.unitId, m.unitIds.length ? m.unitIds : [-1]);
	const kondisiProduk = m.unit ? eq(products.unitId, m.unit.id) : inArray(products.unitId, m.unitIds.length ? m.unitIds : [-1]);

	// Keterangan waktu yang tidak terbaca ("bulan depan", "omzet jam 10") → jangan diam-diam dijawab dengan hari ini
	const waktuLain = /\b(depan|besok|lusa|pagi|siang|sore|malam|jam\s+\d+|qris|tunai|cash|transfer|gopay|ovo|shopeepay|grabfood|gofood|shopeefood)\b/.test(t) || (!m.periode.length && /\b((se)?(tahun|bulan|minggu)|(se)?pekan|semester|kuartal|triwulan|dekade|20\d{2}|semua(nya)?|seluruh(nya)?|keseluruhan|selama\s+ini|sejak|awal|tiap|setiap|biasanya)\b/.test(t));

	// ── Jam & hari ramai (dihitung dari transaksi penjualan yang tercatat) ──
	const RAMAI = '(ramai|sepi|sibuk|puncak|laku|laris|banyak|rame|padat)';
	if (m.unit && !/\bjam\s+\d/.test(t) && new RegExp(`\\bjam\\b.*\\b${RAMAI}\\b|\\b${RAMAI}\\b.*\\bjam\\b|\\bkapan\\b.*\\b(ramai|sepi|sibuk)\\b`).test(t)) return jamRamaiInstan(kondisiTrx, kal);
	const tiapHari = /\b(?:tiap|setiap|biasanya|rata-rata)\s+(?:hari\s+)?(senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b/.exec(t);
	if (m.unit && tiapHari && /\b(omzet|omset|penjualan|pemasukan|pendapatan)\b/.test(t)) return hariRamaiInstan(kondisiTrx, kal, tiapHari[1]);
	if (m.unit && new RegExp(`\\bhari\\s+(apa|yang)\\b.*\\b${RAMAI}\\b|\\b${RAMAI}\\b.*\\bhari\\s+(apa|yang)\\b`).test(t)) return hariRamaiInstan(kondisiTrx, kal);

	// ── Piutang: siapa yang berutang, totalnya, atau utang satu orang ──
	if (m.unit && !/\b(supplier|pemasok|vendor|agen)\b|\b(utang|hutang)\s+(saya|kita|kami|usaha|toko)\b/.test(t)) {
		const soalUtang = /\b(h?utang|berutang|piutang|kasbon|bon)\b|\bbelum\s+(bayar|lunas)\b|\buang\b.*\bdi\s+orang\b/.test(t);
		if (soalUtang) {
			const jawab = await piutangInstan(m.unit, t, kal);
			if (jawab) return jawab;
		}
	}

	// ── Stok yang perlu di-restock / hampir habis ──
	if (/\b(stok|barang|produk|bahan)\b.*\b(menipis|hampir\s+habis|mau\s+habis|akan\s+habis|segera\s+habis)\b|\b(perlu|harus)\s+(di-?)?restock\b|\brestock\s+apa\b|\bapa\s+(saja\s+)?yang\s+(perlu|harus)\s+(segera\s+)?(di-?)?(restock|dibeli|distok|belanja)\b|\b(perlu|harus|mesti)\s+(belanja|beli|stok|restock)\s+apa\b|\bapa\s+yang\s+(mau|hampir|akan)\s+habis\b|\b(stok|persediaan)\s+apa\b.*\b(menipis|habis|dibeli|kurang|sedikit)\b/.test(t)) {
		return stokPerluRestock(kondisiTrx, kondisiProduk, kal);
	}

	// ── Harga jual ──
	if (/\bharga\b|\bdijual\s+berapa\b/.test(t) && !/\b(beli|modal|pokok|hpp|kalau|jadi)\b/.test(t)) {
		const cocok = produkDisebut(t, await daftarProduk(kondisiProduk));
		if (cocok.length) return { reply: `${cocok.map((d) => `• **${d.nama}**: harga jual **${rp(d.harga)}**, stok ${ID(d.stok)}`).join('\n')}${CATATAN}`, suggestions: ['Produk terlaris bulan ini', 'Apa saja yang perlu di-restock?'], intent: 'instan:harga' };
	}

	// ── Stok satu produk ──
	if (/\b(stok|sisa|persediaan|tersisa)\b|\b(masih|tinggal)\s+(ada\s+)?berapa\b/.test(t)) {
		const daftar = await daftarProduk(kondisiProduk);
		const disebut = produkDisebut(t, daftar);
		if (disebut.length) {
			const pred = await prediksiHabis(kondisiTrx, disebut, kal);
			const baris = pred.map((x) => {
				const kapan = x.hari === null ? 'belum ada penjualan 14 hari terakhir' : x.stok === 0 ? '**sudah habis**' : `perkiraan habis **±${x.hari} hari lagi** (laju ${ID(x.laju)}/hari)`;
				return `• **${x.nama}**: stok **${ID(x.stok)}** (minimum ${ID(x.minStok)}) — ${kapan}${x.restock > 0 ? `, saran restock ${ID(x.restock)}` : ''}`;
			});
			return { reply: `${baris.join('\n')}${CATATAN}`, suggestions: ['Apa saja yang perlu di-restock?', 'Produk terlaris bulan ini'], intent: 'instan:stok' };
		}
	}

	// ── Produk terlaris ──
	if (/\b(terlaris|paling\s+laris|paling\s+laku|paling\s+banyak\s+(terjual|dibeli|laku)|(menu|produk)\s+(favorit|andalan)|best\s?seller|produk\s+favorit)\b/.test(t)) {
		const p = m.periode[0] || { label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -29), akhir: kal.besok };
		return terlaris(kondisiTrx, kondisiProduk, p);
	}

	// ── Saldo kas ──
	if (/\bsaldo(\s+kas)?\b/.test(t) && !/\b(bank|rekening|piutang|hutang)\b/.test(t) && m.unit) {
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
	if ((mintaMasuk || mintaKeluar || mintaSelisih) && !waktuLain && !lain.length && !/\b(produk|menu|item|per\s+hari|rata|paling|(belanja|beli)\s+apa|terbesar|terbanyak|apa\s+saja|untuk\s+apa|dari\s+mana)\b/.test(t)) {
		const p = m.periode[0] || { label: `hari ini`, mulai: kal.hariIni, akhir: kal.besok };
		return angkaPeriode(kondisiTrx, p, kal, { mintaMasuk, mintaKeluar, mintaSelisih }, m.unit ?? null);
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

const dua = (/** @type {number} */ n) => String(n).padStart(2, '0');

/**
 * Jam tersibuk 30 hari terakhir, dari jam pencatatan penjualan.
 * @param {any} kondisiTrx
 * @param {ReturnType<typeof kalender>} kal
 * @returns {Promise<JawabanInstan>}
 */
async function jamRamaiInstan(kondisiTrx, kal) {
	const jam = sql`HOUR(${transaksi.tanggal})`;
	const rows = await db
		.select({ jam, n: sql`COUNT(*)`, total: sql`SUM(${transaksi.nominal})` })
		.from(transaksi)
		.where(and(kondisiTrx, eq(transaksi.kategoriTrx, 'MASUK'), gte(transaksi.tanggal, geserHari(kal.hariIni, -29) + ' 00:00:00')))
		.groupBy(jam);
	const data = rows.map((r) => ({ jam: Number(r.jam), n: Number(r.n), total: Number(r.total) }));
	const jumlah = data.reduce((a, r) => a + r.n, 0);
	if (jumlah < 20) return { reply: `Datanya belum cukup kak: baru ${ID(jumlah)} penjualan tercatat dalam 30 hari terakhir. Catat penjualan saat terjadi (lewat Kasir atau chat), nanti jam ramainya kelihatan.${CATATAN}`, suggestions: ['Produk terlaris bulan ini', 'Omzet hari ini'], intent: 'instan:jam' };
	const urut = [...data].sort((a, b) => b.n - a.n);
	const baris = urut.slice(0, 3).map((r, i) => `${i + 1}. **${dua(r.jam)}.00–${dua((r.jam + 1) % 24)}.00** — ${ID(r.n)} penjualan (${rp(r.total)})`);
	const sepi = urut[urut.length - 1];
	const deret = [...data].sort((a, b) => a.jam - b.jam);
	return {
		reply: `Jam ramai 30 hari terakhir:\n\n${baris.join('\n')}${data.length > 3 ? `\n\nJam buka paling sepi: ${dua(sepi.jam)}.00–${dua((sepi.jam + 1) % 24)}.00 (${ID(sepi.n)} penjualan).` : ''}\n\nDihitung dari jam penjualan **dicatat**. Kalau penjualan dicatat sekaligus malam hari, hasilnya mengikuti jam pencatatan.${CATATAN}`,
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
 * @returns {Promise<JawabanInstan>}
 */
async function hariRamaiInstan(kondisiTrx, kal, diminta) {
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
		reply: `${satu ? `Rata-rata omzet hari ${satu.nama}: **${rp(satu.rata)}** (dari ${satu.n} hari ${satu.nama}).\n\n` : ''}Hari paling ramai: **${urut[0].nama}**, rata-rata ${rp(urut[0].rata)} per hari.\nHari paling sepi: **${urut[urut.length - 1].nama}**, rata-rata ${rp(urut[urut.length - 1].rata)} per hari.\n\nDihitung dari 8 minggu terakhir, hanya hari yang ada penjualannya.${CATATAN}`,
		chartData: grafikBatang(deret.map((x) => x.nama), [{ label: 'Rata-rata omzet', data: deret.map((x) => x.rata) }]),
		suggestions: ['Jam berapa paling ramai?', 'Tips menaikkan omzet di hari sepi'],
		intent: 'instan:hari'
	};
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
	const dipakai = orang.length ? orang : semua;
	const tautan = `\n\n[Piutang](/finance/${unit.slug}/piutang)`;
	const suggestions = ['Omzet bulan ini', 'Berapa saldo kas sekarang?'];
	if (!dipakai.length) return { reply: `Tidak ada piutang yang belum lunas kak 👍 Kalau ada yang berutang tetapi belum tercatat, tambahkan di halaman Piutang.${tautan}${CATATAN}`, suggestions, intent: 'instan:piutang' };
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
		reply: `${orang.length ? 'Sisa utangnya' : `Total piutang yang belum lunas **${rp(total)}** dari ${ID(per.size)} pelanggan`}:\n\n${baris.join('\n')}${per.size > 10 ? `\n…dan ${per.size - 10} pelanggan lain.` : ''}\n\nAngka sudah dikurangi cicilan yang tercatat.${tautan}${CATATAN}`,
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
