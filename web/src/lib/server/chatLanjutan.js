/**
 * Jawaban singkat atas pertanyaan AI sendiri, dan pertanyaan lanjutan yang tidak diulang lengkap.
 * AI bertanya "uang masuk atau keluar?" lalu pengguna membalas "masuk" → digabung menjadi kalimat utuh
 * supaya diproses aturan yang sama dengan kalimat biasa.
 */
import { normalisasi } from '$lib/server/chatNormal';
import { arahDariTeks, deteksiTopik, hapusTanggal, jadikanPerintahCatat, jumlahNominal, kalimatTanya, periodeDariTeks, tanpaPeriode } from '$lib/server/chatKonteks';

const SETUJU = /^(ya+|iya+|y|yes|yoi|yup|ok|oke|okay|betul|benar|bener|boleh|siap|sip|gas|lanjut|catat|catat\s+aja|jadi|sudah)(\s+(ya|kak|dong|catat|aja|saja|betul|benar|min))*[.!]*$/;
const JAWAB_MASUK = /^(yang\s+)?(no(mor)?\s*)?(1|satu|pertama|(uang\s+)?masuk|pemasukan|pendapatan|penjualan|jualan)(\s+(kak|ya|dong|aja|saja|uangnya))*[.!]*$|^dari\s+(pembeli|pelanggan|customer|konsumen|penjualan)\b/;
const JAWAB_KELUAR = /^(yang\s+)?(no(mor)?\s*)?(2|dua|kedua|(uang\s+)?keluar|pengeluaran|beli|belanja)(\s+(kak|ya|dong|aja|saja|uangnya))*[.!]*$|^(ke|buat|untuk|bayar)\s+(supplier|pemasok|agen|belanja|toko)\b/;
const UANG = '(?:rp\\.?\\s*)?\\d[\\d.,]*(?:\\s*(?:rb|ribu|k|jt|juta)\\b)?(?:\\s*rupiah)?';
const WAKTU = '(?:tadi|barusan|kemarin|hari\\s+ini|pagi|siang|sore|malam|tanggal|tunai|cash|qris|transfer|pakai|via|bayar|ya|kak|aja|saja|\\d|/|-|\\s)*';
const HANYA_NOMINAL = new RegExp(`^(?:\\d{1,3}\\s*(?:kg|kilo|liter|dus|pak|pack|karung|sak|galon|tabung|ikat|kotak|bal|pcs|biji|buah|bungkus|botol)\\s+)?(?:harganya|totalnya|nominalnya|harga|total)?\\s*${UANG}${WAKTU}$`);
const RALAT = new RegExp(`^(?:eh|salah|maaf|sori|sorry|ralat|maksudnya|maksud\\s+saya|bukan|harusnya|seharusnya|yang\\s+benar|jadi|kurang|lupa|ganti|ubah|[\\s,])*\\s*(${UANG})\\s*(?:kak|ya|deh)?$`);
const AI_KARTU = /terdeteksi/i;
const PENGISI = /^(kalau|kalo|terus|trus|lalu|dan|yang|untuk|gimana|bagaimana|berapa|nih|dong|sih|kak|ya|coba|cek|lihat|sama|juga|itu|di|pas|waktu|oh|ok|oke)$/;

const BATAL = /^(gak|ga|nggak|enggak|tidak|ndak|jangan|batal|batalin|batalkan|cancel|skip)(\s+(usah|jadi|perlu|dulu|deh|kak|ya|aja|saja|dicatat|bukan))*[.!]*$/;
const JUMLAH = '\\b\\d{1,3}\\b(?!\\s*(?:rb|ribu|k|jt|juta)\\b)(?![.,]\\d)';

/**
 * "gak jadi" sesudah AI bertanya atau menampilkan kartu.
 * @param {string} pesanN
 * @param {unknown} history
 */
export function membatalkan(pesanN, history) {
	if (!BATAL.test(String(pesanN || '').trim()) || !Array.isArray(history)) return false;
	const akhir = history[history.length - 1];
	return !!akhir && typeof akhir === 'object' && akhir.role !== 'user' && /dicatat|saya catat|uang masuk|nominalnya berapa|produk yang mana|maksudnya produk ini|terdeteksi/i.test(String(akhir.content || '').replace(/\*/g, ''));
}

/**
 * "simpan" / "ya" / "hapus" sesudah kartu tampil: chat tidak bisa menekan tombol kartu, jadi harus dijelaskan.
 * @param {string} pesanN
 * @param {unknown} history
 * @returns {'simpan' | 'hapus' | null}
 */
export function perintahKartu(pesanN, history) {
	const t = String(pesanN || '').trim();
	const akhir = Array.isArray(history) ? history[history.length - 1] : null;
	if (!akhir || typeof akhir !== 'object' || akhir.role === 'user' || !AI_KARTU.test(String(akhir.content || '').replace(/\*/g, ''))) return null;
	if (/^(ya\s+|ok\s+|oke\s+|tolong\s+)?(simpan|save|catat|masukkan|masukin)(kan|in)?(\s+(aja|saja|ya|kak|dong|itu|ini|semua|transaksinya))*[.!]*$|^(ya+|iya+|betul|benar|bener|lanjut|gas|siap)(\s+(ya|kak|dong|simpan|catat|betul|benar))*[.!]*$/.test(t)) return 'simpan';
	if (/^(tolong\s+)?(hapus|delete|buang)(kan|in)?(\s+(aja|saja|ya|kak|dong|itu|ini|semua|kartunya|transaksinya))*[.!]*$/.test(t)) return 'hapus';
	return null;
}

const pengisiSaja = (/** @type {string} */ t) => t.replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean).every((k) => PENGISI.test(k));

/**
 * @param {string} pesanN  pesan sekarang, sudah dinormalisasi
 * @param {unknown} history  riwayat mentah dari aplikasi (terlama → terbaru, tanpa pesan sekarang)
 * @returns {string | null}  kalimat utuh pengganti, atau null bila bukan lanjutan
 */
export function gabungJawaban(pesanN, history) {
	const t = String(pesanN || '').trim();
	if (!t || t.length > 80 || !Array.isArray(history)) return null;
	const riwayat = history
		.slice(-10)
		.filter((h) => h && typeof h === 'object' && typeof h.content === 'string' && h.content.trim())
		.map((h) => ({ pengguna: h.role === 'user', isi: String(h.content).slice(0, 1500) }));
	const akhir = riwayat[riwayat.length - 1];
	if (!akhir || akhir.pengguna) return null;
	// Pesan pengguna sebelumnya dibaca utuh juga: "beli gula" → "50rb" → "eh salah 60rb"
	/** @type {string[]} */
	const tanyaSebelum = [];
	riwayat.forEach((h, i) => {
		if (!h.pengguna) return;
		const teks = normalisasi(h.isi).teks;
		tanyaSebelum.push(lanjut(teks, tanyaSebelum, riwayat[i - 1]?.pengguna === false ? riwayat[i - 1].isi : '') ?? teks);
	});
	return tanyaSebelum.length ? lanjut(t, tanyaSebelum, akhir.isi) : null;
}

/**
 * @param {string} t  pesan sekarang
 * @param {string[]} tanyaSebelum  pesan pengguna sebelumnya, sudah utuh
 * @param {string} isiAi  balasan AI terakhir
 * @returns {string | null}
 */
function lanjut(t, tanyaSebelum, isiAi) {
	const sebelum = tanyaSebelum[tanyaSebelum.length - 1];
	if (!sebelum || !isiAi || t.length > 80 || BATAL.test(t)) return null;
	const ai = isiAi.replace(/\*/g, '');

	// ── AI bertanya arah uang ──
	if (/uang masuk atau uang keluar|pengeluaran atau pemasukan/i.test(ai)) {
		const terbalik = /pengeluaran atau pemasukan/i.test(ai);
		const nomor = /^(yang\s+)?(no(mor)?\s*)?(1|2|satu|dua|pertama|kedua)\b/.test(t);
		const arah = JAWAB_MASUK.test(t) ? 'masuk' : JAWAB_KELUAR.test(t) ? 'keluar' : null;
		if (!arah) return null;
		const masuk = nomor && terbalik ? arah === 'keluar' : arah === 'masuk';
		if (terbalik) return `${masuk ? 'jual' : 'beli'} ${sebelum}`;
		return `catat uang ${masuk ? 'masuk' : 'keluar'}: ${sebelum.replace(/^(tolong\s+)?(catat(kan)?|input)\s+/, '')}`;
	}
	// ── AI bertanya nominal ──
	if (/nominalnya berapa/i.test(ai) && jumlahNominal(sebelum) === 0 && HANYA_NOMINAL.test(t) && jumlahNominal(hapusTanggal(t)) === 1) return `${sebelum} ${t}`;
	// ── AI bertanya produk yang mana: "laku 3 es teh" + "yang manis" ──
	if (/produk yang mana|maksudnya produk ini/i.test(ai) && !/\d/.test(t) && t.split(/\s+/).length <= 4 && !periodeDariTeks(t).length && !kalimatTanya(t) && !deteksiTopik(t).some((x) => x !== 'produk')) return `${sebelum} ${t.replace(/^yang\s+/, '').replace(/\s+(aja|saja|kak|ya)$/, '')}`;
	// ── AI menawarkan mencatat ──
	if (/dicatat sebagai penjualan/i.test(ai) && SETUJU.test(t)) return `jual ${sebelum}`;
	if (/belum saya catat|sepertinya ini belum terjadi/i.test(ai) && !/utang pelanggan|bukan omzet/i.test(ai) && (SETUJU.test(t) || /^sudah\b.{0,25}$/.test(t))) return jadikanPerintahCatat(sebelum);

	// ── Ralat kartu yang baru dibuat: "eh salah 60rb" ──
	if (AI_KARTU.test(ai) && !kalimatTanya(t)) {
		const ralat = /^(eh|salah|maaf|sori|sorry|ralat|maksud|bukan|harusnya|seharusnya|yang\s+benar|ganti|ubah)/.test(t);
		// "eh keluar" → arah kartu dibalik
		const arahBaru = ralat ? /\b(masuk|keluar|pemasukan|pengeluaran)\s*(kak|ya|deh)?$/.exec(t)?.[1] : null;
		if (arahBaru && jumlahNominal(hapusTanggal(sebelum)) === 1) return `catat uang ${/masuk/.test(arahBaru) || arahBaru === 'pemasukan' ? 'masuk' : 'keluar'}: ${sebelum.replace(/^(tolong\s+)?(catat(kan)?|input)\s+/, '').replace(/^uang\s+(masuk|keluar)\s*:\s*/, '')}`;
		// "harganya 4500", "jadi 7", "totalnya 20rb", "pakai qris" sesudah kartu
		const cara = /^(?:eh\s+|itu\s+)?(?:(?:di)?bayar(?:nya)?\s+)?(?:pakai\s+|lewat\s+|via\s+|dengan\s+)?(tunai|cash|qris|transfer|debit|gopay|ovo|dana|shopeepay)\s*(?:kak|ya|deh|aja|saja)?$/.exec(t)?.[1];
		if (cara) return `${sebelum.replace(/\s+(?:di)?(?:bayar\s+)?(?:pakai\s+|lewat\s+|via\s+)?(?:tunai|cash|qris|transfer|debit|gopay|ovo|dana|shopeepay)\b/g, '')} bayar ${cara}`;
		const jualan = /\b(jual|laku|terjual)\b/.test(sebelum) && jumlahNominal(hapusTanggal(sebelum)) === 0;
		if (jualan && jumlahNominal(t) === 1) {
			const h = new RegExp(`^(harga|total)(?:nya)?\\s+(${UANG})\\s*(?:kak|ya|aja|saja)?$`).exec(t);
			if (h) return `${sebelum} ${h[1]} ${h[2]}`;
		}
		// "eh 6" sesudah "jual es teh 5" → jumlahnya diralat
		const jumlahBaru = /\b(\d{1,3})\s*(kak|ya|deh|aja|saja|gelas|cup|porsi|pcs|biji|buah|bungkus|botol)?$/.exec(t);
		const jumlahLama = hapusTanggal(sebelum).match(new RegExp(JUMLAH, 'g'));
		if ((ralat || /^jadi\s+\d/.test(t)) && jumlahBaru && jumlahNominal(t) === 0 && jumlahLama?.length === 1 && /\b(jual|laku|terjual)\b/.test(sebelum)) return sebelum.replace(new RegExp(JUMLAH), jumlahBaru[1]);
		// "kemarin" sesudah kartu → tanggalnya
		if (/^(itu\s+|tadi\s+|eh\s+)?(tanggal\s+\d[\d\/ a-z-]*|kemarin|\d+\s+hari\s+lalu)\s*(kak|ya)?$/.test(t) && hapusTanggal(sebelum) === sebelum && !/\bkemarin\b/.test(sebelum)) return `${sebelum} ${t.replace(/^(itu|eh|tadi)\s+/, '')}`;
		const m = RALAT.exec(t);
		if (m && /^(eh|salah|maaf|sori|sorry|ralat|maksud|bukan|harusnya|seharusnya|yang\s+benar|ganti|ubah)/.test(t) && jumlahNominal(hapusTanggal(sebelum)) === 1) {
			const lama = hapusTanggal(sebelum).match(new RegExp(`(?:rp\\.?\\s*)?\\d[\\d.,]*\\s*(?:rb|ribu|k|jt|juta)\\b|rp\\.?\\s*\\d[\\d.,]*|\\d{1,3}(?:\\.\\d{3})+|\\b\\d{4,}\\b`, 'i'));
			if (lama) return sebelum.replace(lama[0], m[1]);
		}
		// "tambah es batu 20rb" sesudah kartu belanja → searah dengan kartu sebelumnya
		const lagi = /^(?:tambah(?:in)?|sama|terus|dan|plus|juga|satu\s+lagi)\s+(?!(?:produk|menu|stok|barang|item|karyawan|pelanggan|akun|unit)\b)(.+)$/.exec(t);
		if (lagi && /^(catat\s+)?(jual|laku|terjual)\b/.test(sebelum) && jumlahNominal(lagi[1]) === 0 && /\b\d{1,3}\b/.test(lagi[1])) return `jual ${lagi[1]}`;
		if (lagi && jumlahNominal(lagi[1]) === 1 && !arahDariTeks(lagi[1])) {
			const arah = arahDariTeks(sebelum);
			if (arah) return `catat uang ${arah === 'Masuk' ? 'masuk' : 'keluar'}: ${lagi[1]}`;
		}
	}

	// ── Pertanyaan lanjutan yang hanya mengganti waktu: "kalau kemarin?" ──
	if (jumlahNominal(hapusTanggal(t)) === 0 && periodeDariTeks(t).length && pengisiSaja(tanpaPeriode(t))) {
		const induk = [...tanyaSebelum].reverse().find((x) => !pengisiSaja(tanpaPeriode(x)));
		if (induk && jumlahNominal(hapusTanggal(induk)) === 0) {
			const inti = tanpaPeriode(induk).replace(/[?.!]+$/, '').trim();
			if (inti && !/^(halo|hai|terima\s+kasih|makasih)\b/.test(inti)) return `${inti} ${t.replace(/^(kalau|kalo|terus|trus|lalu|dan|oh|ok|oke)\s+/g, '').replace(/\b(gimana|bagaimana|berapa)\b/g, '').replace(/[?.!]+$/, '').trim()}?`;
		}
	}
	// ── "yang tertinggi kapan", "per hari", "rata-ratanya" sesudah menanyakan omzet/pengeluaran/untung ──
	const pokok = /\b(omzet|penjualan|pemasukan|pendapatan|pengeluaran|untung|laba)\b/.exec(sebelum)?.[1];
	if (pokok && jumlahNominal(hapusTanggal(sebelum)) === 0 && !periodeDariTeks(t).length) {
		const waktu = sisaPeriode(sebelum);
		const isi = t.replace(/^(kalau|terus|lalu|dan|oh|ok|oke|yang)\s+/g, '').replace(/[?.!\s]+$/, '');
		if (/^(per|tiap|setiap)\s+(hari|bulan)$|^(harian|bulanan)$/.test(isi)) return `${pokok} ${isi} ${waktu}`.trim();
		if (/^(rata[\s-]*rata)(nya)?(\s+(per\s+hari|sehari|harian|berapa))*$/.test(isi)) return `rata-rata ${pokok} per hari ${waktu}`.trim();
		if (/^(hari\s+(apa\s+)?)?(paling\s+)?(tertinggi|terendah|tinggi|rendah|ramai|sepi|besar|gede|kecil)(\s+(kapan|hari\s+apa|tanggal\s+berapa))$/.test(isi)) return `${pokok} ${/rendah|sepi|kecil/.test(isi) ? 'terendah' : 'tertinggi'} ${waktu} tanggal berapa`;
		if (/^(paling\s+(besar|gede|banyak)|terbesar)(\s+(apa|buat\s+apa))?$/.test(isi)) return /pengeluaran/.test(pokok) ? `pengeluaran terbesar ${waktu}` : `${pokok} tertinggi ${waktu} tanggal berapa`;
	}
	// ── "pengeluaran?" sesudah "omzet kemarin": periodenya tetap ──
	const ganti = /^(?:kalau\s+|kalo\s+|terus\s+|lalu\s+|dan\s+)?(omzet|penjualan|pemasukan|pengeluaran|untung|laba)(?:nya)?(?:\s+(?:berapa|gimana))?[?\s]*$/.exec(t)?.[1];
	if (ganti && pokok && jumlahNominal(hapusTanggal(sebelum)) === 0 && sisaPeriode(sebelum)) return `${ganti} ${sisaPeriode(sebelum)}`;
	// ── "harganya?", "stoknya?", "modalnya?" sesudah menanyakan satu produk ──
	const sifat = /^(?:kalau\s+|terus\s+|lalu\s+|dan\s+)?(harga|stok|modal|hpp|margin|untung)(?:nya)?(?:\s+(?:jual(?:nya)?|berapa|gimana))*[?\s]*$/.exec(t)?.[1];
	const barang = /^(?:cek\s+|lihat\s+|berapa\s+)?(?:harga|stok|modal|hpp|margin|untung)(?:\s+(?:jual|modal|per))?\s+(.+?)(?:\s+berapa)?[?\s]*$/.exec(sebelum)?.[1];
	if (sifat && barang && !periodeDariTeks(sebelum).length && !/\b(produk|barang|menu|semua|habis|menipis|paling)\b/.test(barang)) return `${sifat} ${barang}?`;
	// ── "yang jatuh tempo" sesudah menanyakan utang pelanggan ──
	if (/^(yang\s+)?(sudah\s+)?(jatuh\s+tempo|telat|lewat\s+tempo)[?\s]*$/.test(t) && /\b(utang|berutang|hutang|piutang|kasbon|ngutang)\b/.test(sebelum)) return 'utang pelanggan yang jatuh tempo';
	// ── "bu siti" sesudah menanyakan siapa yang berutang ──
	if (/^(kalau\s+)?(bu|ibu|pak|bapak|mas|mbak|mba|bang|kak)\s+[a-z]+[?\s]*$/.test(t) && /\b(utang|berutang|hutang|piutang|kasbon|ngutang)\b/.test(sebelum)) return `utang ${t.replace(/^kalau\s+/, '').replace(/[?\s]+$/, '')} berapa`;
	// ── "berapa totalnya" sesudah menanyakan piutang ──
	if (/^(jadi\s+)?(berapa\s+)?(total|jumlah)(nya)?(\s+berapa)?[?\s]*$/.test(t) && /\b(utang|berutang|hutang|piutang|kasbon|belum\s+(bayar|lunas))\b/.test(sebelum)) return 'total piutang berapa';
	return null;
}

/** Bagian waktu dari pertanyaan sebelumnya: "omzet bulan ini berapa" → "bulan ini". @param {string} teks */
function sisaPeriode(teks) {
	const p = periodeDariTeks(teks);
	if (p.length !== 1) return '';
	const tanpa = new Set(tanpaPeriode(teks).split(/\s+/));
	const sisa = teks.replace(/[?.!]+$/, '').split(/\s+/).filter((k) => !tanpa.has(k)).join(' ');
	return periodeDariTeks(sisa)[0]?.mulai === p[0].mulai ? sisa : '';
}
