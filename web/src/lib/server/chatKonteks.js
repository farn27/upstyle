/**
 * Logika murni chat AI (tanpa basis data): deteksi topik, periode waktu, jenis pesan, perapian riwayat,
 * dan penyaringan tautan. Dipisah dari routes/api/chat/+server.js supaya bisa diuji.
 *
 * Perbaikan dibanding deteksi lama (chatIntent.detectIntent):
 *  - pola memakai batas kata: dulu "sp" pada "mie goreng spesial" terbaca KPI/SP karyawan,
 *    "mobil" pada "mobile" terbaca aset, "kas" pada "kasir" terbaca keuangan, "log" pada "katalog" terbaca audit;
 *  - satu pesan boleh punya beberapa topik ("omzet dan stok menipis" → keuangan + produk);
 *  - pertanyaan susulan pendek ("kenapa?", "kalau bulan lalu?") memakai topik pesan sebelumnya.
 */

const WIB_MS = 7 * 60 * 60 * 1000;
const HARI_MS = 86_400_000;

/** @typedef {{ key: string, pola: RegExp }} Topik */

/** Urutan = prioritas bila dibatasi. Semua pola memakai batas kata. */
/** @type {Topik[]} */
export const TOPIK = [
	{ key: 'keuangan', pola: /\b(omzet|omset|pemasukan|pendapatan|pengeluaran|biaya|beban|laba|rugi|untung|profit|keuangan|kas|saldo|uang|cash\s?flow|arus\s?kas|boros|hemat|margin|modal|keuntungan|penghasilan|cuan|belanja|belanjaan|rata-rata|rata\s+rata|penjualan|rekap|rangkum|rangkuman)\b/ },
	{ key: 'produk', pola: /\b(stok|stock|produk|barang|menu|item|laris|terlaris|laku|best\s?seller|paling\s+laku|menipis|dead\s?stock|persediaan|inventori|porsi|cup|terjual|harga|dibeli|favorit|distok)\b|\bhabis\b(?!\s+(berapa|rp|\d|buat|untuk))/ },
	{ key: 'kasir', pola: /\b(kasir|pos|struk|order|pesanan|metode\s+bayar|qris|shift)\b/ },
	{ key: 'tren', pola: /\b(tren|trend|grafik|chart|perkembangan|naik|turun|bandingkan|banding|dibanding(kan)?|perbandingan|meningkat|menurun|pertumbuhan|ramai|sepi|sibuk)\b|\bjam\s+berapa\b/ },
	{ key: 'riwayat', pola: /\b(transaksi|riwayat|catatan|mutasi)\b/ },
	{ key: 'piutang', pola: /\b(piutang|hutang|utang|tagihan|jatuh\s+tempo|invoice|faktur|bon|kasbon|berutang|belum\s+(bayar|lunas))\b/ },
	{ key: 'karyawan', pola: /\b(karyawan|pegawai|staf|staff|sdm|absen|absensi|hadir|kehadiran|cuti|lembur|payroll|gaji|gajian|telat(?!\s+(?:bayar|lunas))|terlambat(?!\s+(?:bayar|lunas)))\b/ },
	{ key: 'kpi', pola: /\b(kpi|penilaian\s+kinerja|kinerja\s+karyawan|performa\s+karyawan)\b/ },
	{ key: 'penggajian', pola: /\b(komponen\s+gaji|tunjangan|potongan\s+gaji|slip\s+gaji|bpjs)\b/ },
	{ key: 'pelanggan', pola: /\b(pelanggan|customer|klien|kontak|prospek|crm|deal|pipeline|langganan)\b/ },
	{ key: 'sales', pola: /\b(quotation|penawaran|sales\s+order|target\s+(sales|penjualan)|komisi)\b/ },
	{ key: 'marketing', pola: /\b(kampanye|campaign|iklan|ads|leads?|landing\s+page|voucher|diskon|promo|roas|marketing|pemasaran)\b/ },
	{ key: 'cs', pola: /\b(tiket|ticket|keluhan|komplain|helpdesk|layanan\s+pelanggan|customer\s+service)\b/ },
	{ key: 'ecommerce', pola: /\b(toko\s+online|e-?commerce|storefront|marketplace|shopee|tokopedia|katalog\s+online)\b/ },
	{ key: 'pengadaan', pola: /\b(supplier|pemasok|vendor|po|purchase\s+order|pembelian|restock|kulakan|belanja\s+bahan)\b/ },
	{ key: 'aset', pola: /\b(aset|asset|penyusutan|kendaraan|mesin|peralatan)\b/ },
	{ key: 'pajak', pola: /\b(pajak|ppn|pph|npwp)\b/ },
	{ key: 'anggaran', pola: /\b(anggaran|budget)\b/ },
	{ key: 'approval', pola: /\b(persetujuan|approval|reimburse|disetujui)\b/ },
	{ key: 'gudang', pola: /\b(gudang|opname|stok\s+opname|selisih\s+stok)\b/ },
	{ key: 'akuntansi', pola: /\b(coa|bagan\s+akun|chart\s+of\s+accounts?|jurnal|buku\s+besar|neraca)\b/ },
	{ key: 'tutup_buku', pola: /\b(tutup\s+buku|closing|kunci\s+periode)\b/ },
	{ key: 'audit', pola: /\b(log|audit|jejak|aktivitas\s+(akun|pengguna|sistem)|siapa\s+yang\s+(hapus|menghapus|ubah|mengubah))\b/ },
	{ key: 'bantuan', pola: /\b(cara|caranya|langkah|tutorial|panduan|fitur|dimana|di\s+mana|letak|halaman|menu\s+apa|bisa\s+apa)\b/ }
];

/**
 * Topik pesan, urut prioritas, maksimal `maks`.
 * @param {string} teks
 * @param {number} [maks]
 * @returns {string[]}
 */
export function deteksiTopik(teks, maks = 3) {
	const t = String(teks || '').toLowerCase();
	const hasil = TOPIK.filter(({ pola }) => pola.test(t)).map(({ key }) => key);
	// "cara tambah produk" = pertanyaan bantuan, bukan permintaan data produk
	if (hasil.includes('bantuan') && /\b(cara|caranya|langkah|tutorial|panduan)\b/.test(t)) return ['bantuan'];
	return hasil.slice(0, maks);
}

// ─── Jenis pesan ────────────────────────────────────────────────────────────

const POLA_SAPAAN = /^(halo+|hai+|hi+|hello|hey|pagi|siang|sore|malam|selamat\s+(pagi|siang|sore|malam)|assalamu.?alaikum|permisi|terima\s*kasih|makasih|makasi|thanks?|thx|ok(e|ey|ay)?|sip|siap|mantap|baik|good|nice|wah|wkwk+|haha+|test|tes|p+|(?:apa|gimana)\s+kabar(?:nya)?|siapa\s+(?:kamu|ini|nama\s*mu|namamu)|kamu\s+(?:itu\s+)?siapa|(?:kamu|ini)\s+(?:itu\s+)?(?:robot|bot|ai|manusia)(?:\s+(?:atau|apa|bukan)\s*(?:manusia|orang|robot|bot)?)?)\b(\s+(ya|yaa|kak|banyak|bang|min|deh|dong|sekali|bro|sis|juga|semua))*[\s!.,?🙏😊👍]*$/i;

/**
 * Sapaan / basa-basi singkat: tidak butuh data usaha sama sekali.
 * @param {string} teks
 */
export function sapaan(teks) {
	const t = String(teks || '').trim();
	return t.length <= 40 && POLA_SAPAAN.test(t);
}

const POLA_TANYA = /\bkapan\b|\b(cukup|sanggup|mampu|kuat)\s+(buat|untuk|bayar|beli)\b|(?:\S+\s+){3}(?<!\b(?:eh|atau|lunas)\s)(tidak|gak|ga|nggak|enggak)\s*(ya|kak|sih|nih|kah)?\s*$|^(kode|nomor|nomer|no\.?|resi)\s+(pesanan|order(an)?|hp|wa|whatsapp|telepon|telp|rekening|rek|resi|invoice|transaksi|antrian|antrean|pelanggan)\b|\b(benar|bener|betul)\s+(tidak|gak|ga|nggak|enggak|kan)\b|\b(sudah|udah)\b.*\bbelum\s*(ya|kak|sih)?$|(?<!\d\S*\s)\bsudah\s+belum\b|\blebih\s+baik\b|\bapakah\b|\b(kemahalan|kemurahan)\b|\batau\s+(tidak|gak|ga|nggak|enggak)\b|\bmending(an)?\b|\?\s*$|^(berapa|apa|apakah|kapan|siapa|bagaimana|gimana|kenapa|mengapa|knp|mana|cek|lihat|tampilkan|tunjukkan|tunjukin|daftar|ringkas|rangkum|rekap|jelaskan|analisa|analisis|bandingkan|ada\s+berapa|ada\s+apa|boleh|bisa|tolong\s+(cek|lihat|analisis|jelaskan|rangkum|tampilkan|bandingkan))\b|\b(berapa|apa\s+saja|apa\s+aja|yang\s+mana|ada\s+berapa|gimana|bagaimana|kenapa|mengapa|kah)\b|\b(untung|rugi|cukup|bisa|boleh|aman|sehat|perlu|realistis|bagus|wajar|mahal|murah)\s+(tidak|gak|ga|nggak|enggak)\b|^(jumlah|persediaan|sebut(in|kan)?|daftar|tampilkan|tunjukkan|lihat(kan)?|kasih\s+tau)\b|\bhari\s+apa\b|\btanggal\s+berapa\b|\bpaling\s+(tinggi|rendah|besar|gede|kecil|dikit|mahal|murah|tidak|gak|ga|nggak|enggak|kurang|sedikit|banyak|laku|laris)\b/i;

/**
 * Kalimat tanya / permintaan informasi (bukan perintah mencatat).
 * @param {string} teks
 */
export function kalimatTanya(teks) {
	// "bisa tolong catat beli gula 50rb" = permintaan mencatat, bukan pertanyaan
	if (/^(bisa|boleh|mohon|minta)\s+(tolong\s+)?(catat|catatkan|catatin|input)\b.*\d/i.test(String(teks || '').trim())) return false;
	return POLA_TANYA.test(String(teks || '').trim());
}

const KATA_TRANSAKSI = /\b(catat|catatkan|input|masukkan|tambah(kan)?\s+transaksi|pendapatan|pemasukan|pengeluaran|penjualan|omzet|omset|biaya|setoran|beli|membeli|bayar|bayarin|dibayar|belanja|jual|menjual|jualan|terjual|laku|dapat|dapet|terima|menerima|diterima|keluar|masuk|setor|tarik|transfer|kirim|borong|restock|kulakan|sewa|gaji|gajian|upah|ongkir|ongkos|cicil|nyicil|mencicil|lunas|lunasi|melunasi|pelunasan|dp|pesanan|orderan|nyetok|terpakai|kepake|ambil\s+uang|cicilan|pembayaran|borongan|hasil)\b/i;
const ADA_UANG = /(rp\.?\s*\d|\d[\d.,]*\s*(rb|ribu|k|jt|juta|rban|ribuan)\b|\b\d{4,}\b|\b\d{1,3}(\.\d{3})+\b)/i;
/** "laku 3 es teh", "5 kopi terjual", "es teh laku 5" — jumlah barang, bukan "3 hari terakhir" */
const JUAL_BARANG = /\b(jual|terjual|laku|penjualan)\b/i;
const JUMLAH_BARANG = /(?<!\b(?:bulan|tahun|minggu|jam|pukul)\s)\b\d{1,3}\b(?!\s*(hari(?!\s+ini)|minggu|pekan|bulan|tahun|jam|menit|persen|%|teratas|besar\b))/i;

/** Biaya yang lazim ditulis tanpa kata kerja: "parkir 5rb", "token listrik 100rb". */
const BIAYA_UMUM = /\b(bensin|bbm|solar|parkir|token|pulsa|kuota|listrik|pdam|wifi|internet|gas|elpiji|iuran|retribusi|servis|service|perbaikan|tukang|upah|gaji|gajian|sewa|kontrakan|ongkir|ongkos|transport|konsumsi|uang\s+makan|makan\s+(siang\s+|malam\s+)?karyawan|pajak|denda|uang\s+sampah|kebersihan|angsuran|thr)\b/i;
const PENGEMBALIAN = /\b(refund|retur|pengembalian\s+(uang|dana)|(balikin|kembalikan|mengembalikan|balikkan|kembaliin)\s+(uang|dana))\b/i;

const UANG = '(?:rp\\.?\\s*)?\\d[\\d.,]*(?:\\s*(?:rb|ribu|k|jt|juta))?(?:\\s*rupiah)?';
/** "50rb buat gula", "habis 50rb untuk lampu", "keluar 50rb": uang yang dipakai. */
const UANG_DIPAKAI = new RegExp(`^${UANG}\\s+(?:buat|untuk)\\b(?!\\s+modal)|\\b(?:habis|keluar)\\s+${UANG}(?![\\w])|\\b(?:keluar|habis)\\s+uang\\b`, 'i');

/** Awalan perintah tegas: "catat …" berarti pengguna memang mau mencatat. */
const AWALAN_CATAT = /^((bisa|boleh|mohon|minta)\s+)?(tolong\s+)?(catat(kan|in)?|input)\b/i;
const buangAwalan = (/** @type {string} */ t) => t.replace(/^((bisa|boleh|mohon|minta)\s+)?(tolong\s+)?(catat(kan|in)?|input|masukkan)\s+/i, '');

const ORANG = '(?:bu|ibu|pak|bapak|bpk|mas|mbak|mba|bang|abang|kak|kakak|teh|mang|om|tante|kang|mbok|koh|cik|pelanggan|pembeli|customer|konsumen|tetangga)';
// "bang asep beli" = orang; "bang beli gula" = sapaan, jadi sesudah gelar wajib ada nama (bukan kata kerja)
const KERJA = '(?:beli|membeli|belanja|bayar|bayarin|membayar|ambil|jual|catat|isi|habis|keluar|kasih|kirim|transfer|tf|setor|borong|pesan|order|lunasi|cicil)';
const SUBJEK = `^(?:(?:pelanggan|pembeli|customer|konsumen|tetangga|orang|ada\\s+yang)\\b(?:\\s+(?!${KERJA}\\b)\\S+){0,2}?|${ORANG}(?:\\s+(?!(?:${KERJA}|untuk|buat|rp|pengeluaran|pemasukan|pendapatan|penjualan|biaya|belanjaan|tadi|barusan|kemarin|hari|pagi|siang|sore|malam|saya|aku|kami|mau|tolong|uang|input|habis|abis|lupa|ini|itu|udah|sudah|baru)\\b)[a-z][a-z.']*){1,3}?)`;
const ORANG_BELANJA = new RegExp(`${SUBJEK}\\s+(borong|beli|membeli|pesan|order|jajan|ambil(?!\\s+uang))\\b`, 'i');
const ORANG_MEMBAYAR = new RegExp(`${SUBJEK}\\s+(bayar|membayar|transfer|tf|trf|lunasi|melunasi|lunas|nyicil|cicil|mencicil|setor|dp)\\b`, 'i');
const KATA_UTANG = /\b(h?utang(nya)?|kasbon(nya)?|bon(nya)?|piutang)\b/i;
const KATA_LUNAS = /\b(bayar|bayarin|membayar|dibayar|pembayaran|lunas|lunasi|melunasi|pelunasan|nyicil|cicil|mencicil|dicicil|cicilan)\b/i;

const CARA_BAYAR = '(?:qris|tunai|cash|kes|transfer|tf|debit|gopay|ovo|dana|shopeepay)';
/**
 * Kalimat tanpa keterangan waktu dan cara bayar, supaya "tadi pagi via qris bu ani bayar 20rb" dibaca
 * sebagai "bu ani bayar 20rb". "bayar tunai" dibuang hanya bila masih ada kata lain yang menentukan arah.
 * @param {string} teks
 */
function intiKalimat(teks) {
	const t = buangAwalan(hapusTanggal(String(teks || '').toLowerCase()))
		.replace(/\b(tadi|barusan|baru\s+saja|kemarin|hari\s+ini)?\s*\b(pagi|siang|sore|malam)(\s+(ini|tadi))?\b|\b(tadi|barusan|kemarin|hari\s+ini|sudah)\b/g, ' ')
		.replace(new RegExp(`\\b(?:via|pakai|pake|lewat|dengan)\\s+${CARA_BAYAR}\\b`, 'g'), ' ')
		.replace(/\s{2,}/g, ' ')
		.replace(/^[\s,.]+/, '')
		.replace(/^(habis|baru|barusan)\s+(?=(jual|terjual|beli|bayar|belanja|dapat)\b)/, '')
		.replace(AWALAN_CATAT, '')
		.trim();
	const tanpa = t
		.replace(new RegExp(`\\b(?:di)?bayar(?:nya)?\\s+${CARA_BAYAR}\\b`, 'g'), ' ')
		.trim()
		.replace(new RegExp(`^${CARA_BAYAR}\\s+|\\s+${CARA_BAYAR}$`, 'g'), ' ')
		.replace(/\s{2,}/g, ' ')
		.trim();
	if (tanpa === t) return t;
	return ARAH_MASUK.test(tanpa) || ARAH_KELUAR.test(tanpa) || BIAYA_UMUM.test(tanpa) || ORANG_BELANJA.test(tanpa) || UANG_DIPAKAI.test(tanpa) || PENGEMBALIAN.test(tanpa) ? tanpa : t;
}

/**
 * Kalimat yang menyebut uang tetapi BELUM (atau tidak jadi) terjadi, sehingga tidak boleh menjadi transaksi:
 * "besok mau beli gula 30rb", "listrik belum bayar 58rb", "tidak jadi beli gula", "ingatkan bayar wifi 100rb".
 * @param {string} teks
 * @returns {'pengingat' | 'batal' | 'belum' | 'andai' | 'target' | 'rencana' | 'info' | null}
 */
export function belumTerjadi(teks) {
	const t = String(teks || '').toLowerCase().trim();
	if (/\b(ingatkan|ingetin|ingatin|jangan\s+lupa)\b/.test(t)) return 'pengingat';
	if (/\bjangan\s+(di)?(catat|input|simpan|masuk(k?an|in)?)\b|\b(tidak|gak|ga|nggak|enggak)\s+(usah|perlu)\s+(di)?(catat|input)\b|\b(tidak|gak|ga|nggak|enggak)\s+jadi\b|\b(batal|dibatalkan|urung)\b/.test(t)) return 'batal';
	if (/\btarget(nya)?\b/.test(t)) return 'target';
	// "catat …" / "belum dicatat: …" = memang minta dicatat
	if (AWALAN_CATAT.test(t) || /\bbelum\s+(ke|ter|di)?(catat|input)/.test(t)) return null;
	if (/\bbelum\b(?!\s+(termasuk|sama|dengan|plus|ongkir|ppn))/.test(t)) return 'belum';
	if (/\b(kalau|kalo|jika|andai(kan)?|seandainya|misal(nya|kan)?|umpama(nya)?)\b/.test(t)) return 'andai';
	if (/\b(pengen|ingin|mau|semoga)\s+(omzet|untung|laba|pendapatan|penjualan)\b/.test(t)) return 'target';
	if (/^(harga|di\s+pasar)\b|(^|\s)di\s+(pasar|agen|toko|warung|supplier|grosir|indomaret|alfamart)\b(?!.*\b(beli|bayar|belanja|jual|laku)\b)(?<!\b(beli|bayar|belanja|jual|laku|habis|keluar|biaya|pengeluaran|kulakan|pendapatan|pemasukan|dapat|catat)\b.*)|\b(nawarin|nawari|menawarkan|ditawari|ditawarin)\b/.test(t)) return 'info';
	// "beli gula 50rb buat besok" sudah terjadi; "tadi"/"sudah" menandakan sudah terjadi
	if (/\b(tadi|sudah|barusan)\b/.test(t)) return null;
	if (/\b(hampir|nyaris)\s+(saja\s+|aja\s+)?(beli|bayar|jual|laku|belanja)\b/.test(t)) return 'batal';
	const inti = t.replace(/\b(buat|untuk|stok)\s+(besok|lusa|nanti|minggu\s+depan)\b/g, ' ').replace(/\b(mau|pengen|ingin)\s+(catat|mencatat|nyatat|input|masukkan)\b/g, ' ');
	if (/\b(rencana(nya)?|berencana|mau|pengen|pingin|ingin|akan|bakal|niat(nya)?|besok|lusa|nanti|(minggu|pekan|bulan)\s+depan)\b/.test(inti)) return 'rencana';
	return null;
}

/**
 * Kalimat rencana/tagihan menjadi perintah catat yang siap diketuk setelah benar-benar terjadi.
 * @param {string} teks
 */
export function jadikanPerintahCatat(teks) {
	const isi = buangAwalan(String(teks || '').trim())
		.replace(/\b(tolong|rencana(nya)?|berencana|mau|pengen|pingin|ingin|akan|bakal|niat(nya)?|besok|lusa|nanti|(minggu|pekan|bulan)\s+depan|belum\s+sempat|belum|ingatkan|ingetin|ingatin|jangan\s+lupa|saya|aku|ya|kak|dong|nih)\b/gi, ' ')
		.replace(/\s{2,}/g, ' ')
		.trim();
	return `catat ${isi}`;
}

/**
 * Perintah mencatat transaksi: tidak berbentuk pertanyaan, sudah terjadi, memuat kata transaksi, dan memuat
 * nominal (atau "jual 2 <produk>" — nominal diambil dari harga produk).
 * @param {string} teks
 */
export function perintahTransaksi(teks) {
	const t = String(teks || '').trim();
	if (!t || kalimatTanya(t) || belumTerjadi(t)) return false;
	const bersih = hapusTanggal(t);
	if (ADA_UANG.test(bersih)) return KATA_TRANSAKSI.test(t) || BIAYA_UMUM.test(t) || PENGEMBALIAN.test(t) || UANG_DIPAKAI.test(intiKalimat(t));
	// "penjualan sabun 4-17 desember" = bertanya soal rentang tanggal, bukan menjual 4 sabun
	if (ORANG_BELANJA.test(intiKalimat(t)) && JUMLAH_BARANG.test(bersih)) return true;
	return JUAL_BARANG.test(t) && JUMLAH_BARANG.test(bersih) && !rentangTanggal(t.toLowerCase(), kalender());
}

/**
 * Pelanggan baru berutang ("bu siti ngutang 50rb", "utang pak budi 50rb"): bukan uang masuk, jadi tidak
 * boleh menjadi transaksi kas; tempatnya di Piutang.
 * @param {string} teks  sudah dinormalisasi
 */
export function perintahPiutang(teks) {
	const t = intiKalimat(teks);
	if (kalimatTanya(t)) return false;
	if (new RegExp(`^${ORANG}\\b.*\\b(ambil|beli|pesan|order|makan|minum)\\b.*\\bbelum\\s+(bayar|lunas|dibayar)\\b`).test(t)) return true;
	// "bu ani beli 8 es teh, ngutang", "jual 8 es teh ke bu ani bayarnya besok": barang keluar, uang belum masuk
	if (JUMLAH_BARANG.test(hapusTanggal(t)) && !/\b(ke|dari)\s+(supplier|pemasok|agen|toko)\b/.test(t) && (JUAL_BARANG.test(t) || new RegExp(`^${ORANG}\\b`).test(t)) && /\b(ngutang|berutang|utang\s+dulu|ngebon|ngasbon|kasbon|belum\s+(bayar|dibayar|lunas)|bayar(nya)?\s+(besok|lusa|nanti|belakangan|minggu\s+depan|bulan\s+depan|pas\s+gajian))\b/.test(t) && !/\b(bayar|lunasi|melunasi|nyicil|cicil)\s+(utang|kasbon)/.test(t)) return true;
	if (!ADA_UANG.test(hapusTanggal(t))) return false;
	if (new RegExp(`^${ORANG}\\b(?:\\s+\\S+){0,2}?\\s+belum\\s+(bayar|lunas|transfer)\\b`).test(t) && !BIAYA_UMUM.test(t)) return true;
	if (KATA_LUNAS.test(t)) return false;
	if (/\b(ke|supplier|pemasok|agen|bank)\b/.test(t) || /^(saya|aku|kami|kita)\b/.test(t)) return false;
	return /\b(berutang|ngutang|ngebon|ngasbon)\b/.test(t) || new RegExp(`^${ORANG}\\b.*\\b(h?utang|kasbon|bon)\\b`).test(t) || new RegExp(`^(h?utang|kasbon|bon)\\s+${ORANG}\\b`).test(t);
}

/**
 * Tambahan modal pemilik: menambah kas tetapi BUKAN omzet, jadi tidak dicatat sebagai pemasukan.
 * @param {string} teks
 */
export function perintahModal(teks) {
	const t = String(teks || '').toLowerCase().trim();
	if (kalimatTanya(t) || belumTerjadi(t) || !ADA_UANG.test(hapusTanggal(t)) || /\b(beli|belanja|bayar)\b/.test(t)) return false;
	if (/^(saldo|kas|uang)\s+awal\b|^modal\s+(kembalian|receh)\b/.test(t)) return true;
	if (/^modal\s+(awal|hari\s+ini|jualan|usaha|dagang|pertama|kerja)\b/.test(t)) return !/\bhabis\b/.test(t);
	return /\b(setor(an)?|tambah(an|kan)?|nambah|suntik(an)?|masukkan|masuk)\s+(uang\s+)?modal\b|\bmodal\s+(nambah|tambah(an)?|bertambah|masuk|dari)\b/.test(t);
}

/**
 * Uang pinjaman atau pindah kas (setor tunai ke bank, isi saldo GoPay): kas berubah, tetapi bukan omzet atau biaya.
 * @param {string} teks
 * @returns {'pinjaman' | 'pindah_kas' | 'arisan' | 'pribadi' | null}
 */
export function bukanOmzetBiaya(teks) {
	const t = String(teks || '').toLowerCase().trim();
	if (kalimatTanya(t) || belumTerjadi(t) || !ADA_UANG.test(hapusTanggal(t))) return null;
	if (/\b(pinjam|pinjem|minjam|minjem|pinjaman|pinjeman|pinjam(in|kan)|pinjemin|meminjam(kan)?)\b/.test(t) && !/\b(bayar|cicil|cicilan|nyicil|angsuran|bunga|beli)\b/.test(t)) return 'pinjaman';
	if (/\b(setor|tarik)\s+tunai\b|\b(tarik|narik|ambil)\s+(uang\s+|duit\s+)?(dari|di)\s+(bank|atm|rekening|rek|tabungan)\b|\b(tarik|narik|ambil)\b.*\bdari\s+(bank|atm|rekening|rek|tabungan)\b|\b(setor|simpan|masukkan|pindah(kan)?)\b.*\bke\s+(bank|rekening|rek|tabungan)\b|^(tukar|tuker|nukar|nuker)\s+(uang|duit|receh)\b|\b(top\s?up|isi\s+saldo)\s+(gopay|ovo|dana|shopeepay|e-?money|e-?wallet)\b/.test(t)) return 'pindah_kas';
	if (/^(?:tolong\s+)?(?:catat(?:kan)?\s+)?uang\s+(?:masuk|keluar)\s*:/.test(t)) return null;
	if (/\b(?:dapat|menang|terima|narik|tarik)\b.*\barisan\b/.test(t)) return 'arisan';
	if (/\bprive\b|\b(?:buat|untuk|keperluan|kebutuhan|biaya)\s+(?:keperluan\s+|kebutuhan\s+|jajan\s+|sekolah\s+|beli\s+)?(?:pribadi|saya\s+sendiri|anak|istri|suami|keluarga|rumah\s+tangga)\b(?!\s*-?\s*(?:buah|kos|yatim))|\b(?:jajan|sekolah|spp|uang\s+saku)\s+anak\b|\bbayar\s+arisan\b(?!\s+(?:pasar|pedagang|toko|usaha))/.test(t) && !/\b(?:jual|laku|terjual)\b/.test(t) && (pecahTransaksi(hapusTanggal(t)) || []).length < 2) return 'pribadi';
	return null;
}

/**
 * "beli gula 20rb minggu lalu": hari pastinya tidak disebut, jadi jangan diam-diam dicatat hari ini.
 * @param {string} teks
 * @returns {string | null}
 */
export function waktuSamar(teks) {
	const t = String(teks || '').toLowerCase();
	// "omzet bulan ini 12jt" = angka gabungan, bukan satu transaksi hari ini
	const gabungan = /^(?:total\s+)?(?:omzet|omset|pemasukan|pendapatan|penjualan|pengeluaran)\s+((?:minggu|pekan|bulan|tahun)\s+ini)\b/.exec(t);
	if (gabungan && !kalimatTanya(t)) return gabungan[1];
	const m = /\b(minggu|pekan|bulan|tahun)\s+(lalu|kemarin)\b/.exec(hapusTanggal(t));
	if (!m || tanggalTerdeteksi(t).length || kalimatTanya(t)) return null;
	// "bayar listrik bulan lalu": tagihannya yang bulan lalu, dibayarnya bisa hari ini
	if (/\b(bayar|gaji|gajian|upah|sewa|tagihan|listrik|cicilan|utang|kasbon|iuran|pajak|wifi|internet|air|pdam)\b/.test(t) || !/\b(beli|belanja|jual|laku|terjual|pengeluaran|pemasukan|kulakan)\b/.test(t)) return null;
	return m[0];
}

/**
 * Untuk jalur yang langsung menyimpan tanpa kartu konfirmasi (WhatsApp): alasan pesan ini tidak boleh dicatat.
 * @param {string} teks  sudah dinormalisasi
 * @returns {string | null}
 */
export function alasanTidakDicatat(teks) {
	if (kalimatTanya(teks)) return 'Ini pertanyaan, bukan transaksi. Belum ada yang dicatat.';
	if (waktuSamar(teks)) return 'Tanggalnya belum jelas. Tulis tanggal pastinya, misalnya "tanggal 5".';
	if (tanggalMustahil(teks)) return 'Tanggalnya tidak ada di kalender. Belum ada yang dicatat.';
	if (perintahAksi(teks)) return 'Perintah ini belum bisa dari chat. Belum ada yang dicatat.';
	if (perintahModal(teks) || bukanOmzetBiaya(teks)) return 'Modal, pinjaman, dan pindah kas bukan omzet atau biaya. Catat di Jurnal Umum.';
	if (perintahPiutang(teks)) return 'Ini utang pelanggan, uangnya belum masuk. Catat di halaman Piutang.';
	if (belumTerjadi(teks)) return 'Transaksi ini sepertinya belum terjadi. Kirim lagi setelah uangnya masuk atau keluar.';
	if (pecahKejadian(teks, kalender().hariIni)) return 'Ada beberapa transaksi dalam satu pesan. Kirim satu transaksi per pesan.';
	if (arahMeragukan(teks)) return 'Belum jelas uang masuk atau keluar. Awali dengan "uang masuk:" atau "uang keluar:".';
	if ((pecahTransaksi(hapusTanggal(teks)) || []).length > 1) return 'Ada beberapa transaksi dalam satu pesan. Kirim satu transaksi per pesan.';
	return null;
}

/**
 * Perintah selain mencatat yang belum bisa dikerjakan dari chat → diarahkan ke halaman yang tepat.
 * @param {string} teks  sudah dinormalisasi
 * @returns {'hapus_transaksi' | 'ubah_transaksi' | 'ubah_harga' | 'ubah_stok' | 'tambah_produk' | null}
 */
export function perintahAksi(teks) {
	const t = String(teks || '').toLowerCase().trim();
	if (!t || kalimatTanya(t) || AWALAN_CATAT.test(t) || /\b(cara|caranya|memori|ingatan)\b/.test(t)) return null;
	const waktuLalu = /\b(tadi|barusan|terakhir|transaksi|catatan|inputan)\b/;
	if (/\b(hapus(in|kan)?|batal|batalkan|batalin|cancel|undo)\b/.test(t) && waktuLalu.test(t)) return 'hapus_transaksi';
	if (/\b(tambah(kan|in)?|buat(kan)?|bikin(in)?|masukkan)\s+(produk|menu|barang|item)\b(?!\s+belanja)/.test(t)) return 'tambah_produk';
	if (/\b(ubah|ganti|naikkan|turunkan|set|atur|jadikan|update)\b.*\bharga\b/.test(t)) return 'ubah_harga';
	if (/\bharga\b(?!.*\b(naik|turun)\b).*\b(jadi|menjadi|diganti|diubah)\b.*\d/.test(t)) return 'ubah_harga';
	if (!ADA_UANG.test(hapusTanggal(t)) && /\b(tambah(kan|in)?|nambah(in)?|masukkan|isi|update|ubah|kurangi|set)\s+(stok|persediaan)\b|\bstok\b.*\b(nambah|bertambah|tambah|berkurang)\b.*\d/.test(t)) return 'ubah_stok';
	if (/\b(ubah|ganti|ralat|koreksi|edit|betulkan|benerin|revisi)\b/.test(t) && waktuLalu.test(t)) return 'ubah_transaksi';
	if (/\b(tadi|barusan|terakhir)\b.*\b(salah|harusnya|seharusnya)\b/.test(t)) return 'ubah_transaksi';
	return null;
}

const ARAH_MASUK = /\b((?:pencairan|cair(?:an)?)\s+(?:gofood|grabfood|shopeefood|shopee|tokopedia|lazada|tiktok|gojek|grab|qris)|pendapatan|pemasukan|penjualan|omzet|omset|penghasilan|terjual|laku|jual|jualan|menjual|terima|menerima|diterima|dibayar|dapat|dapet|pesanan|orderan|uang\s+masuk|dari\s+(pelanggan|pembeli|customer|konsumen))\b|^masuk\s+(rp|\d)/i;
const ARAH_KELUAR = /\b((?:komisi|potongan|admin|fee)\s+(?:gofood|grabfood|shopeefood|shopee|tokopedia|lazada|tiktok|gojek|grab|bank)|pengeluaran|biaya|beban|beli|membeli|belanja|belanjaan|bayar|bayarin|membayar|gaji|gajian|upah|sewa|ongkir|ongkos|kulakan|restock|nyetok|terpakai|kepake|uang\s+keluar|keluar\s+uang|ambil\s+uang|ke\s+(supplier|pemasok|vendor))\b/i;

// "isi pulsa 20rb dibayar pakai gopay": hanya cara bayarnya, bukan tanda uang masuk
const DIBAYAR_VIA = /\b(?:di)?bayar(?:nya)?\s+(?=(?:pakai|pake|pk|via|lewat|dengan)\s+(?:qris|transfer|tf|tunai|cash|gopay|ovo|dana|shopeepay|debit|bca|bri|bni|bsi|mandiri)\b)/gi;

/**
 * Arah transaksi yang tegas dari kata kunci ("pendapatan" → Masuk, "beli" → Keluar); null bila ragu
 * atau kalimat memuat keduanya (dibiarkan diputuskan model atau ditanyakan balik).
 * Siapa yang membayar ikut dilihat: "bu siti bayar utang" = uang masuk, "bayar utang ke agen" = uang keluar.
 * @param {string} teks
 * @returns {'Masuk' | 'Keluar' | null}
 */
export function arahDariTeks(teks) {
	const tanpaCara = String(teks || '').replace(DIBAYAR_VIA, ' ');
	return (tanpaCara !== String(teks || '') && arahInti(tanpaCara)) || arahInti(teks);
}

/** @param {string} teks @returns {'Masuk' | 'Keluar' | null} */
function arahInti(teks) {
	const asli = String(teks || '').trim();
	// Pilihan tegas dari tombol "Catat uang masuk: …"
	const tegas = /^(?:catat\s+)?uang\s+(masuk|keluar)\s*:/i.exec(asli);
	if (tegas) return tegas[1].toLowerCase() === 'masuk' ? 'Masuk' : 'Keluar';
	const t = intiKalimat(asli);
	if (/^(yang|yg)\s+(beli|pesan|order|borong)\b.*\b(bayar|transfer|kasih)\b/i.test(t)) return 'Masuk';
	// "supplier balikin uang" masuk; "pak budi balikin uang" bisa pelunasan pinjaman → tanyakan
	if (/^(supplier|pemasok|vendor|agen|toko|distributor)\b.*\b(balikin|kembalikan|mengembalikan|refund|ngembaliin)\b/i.test(t)) return 'Masuk';
	if (new RegExp(`^${ORANG}\\s+\\S+\\s+(balikin|kembalikan|mengembalikan|ngembaliin)\\b`, 'i').test(t)) return null;
	if (PENGEMBALIAN.test(t)) return /\bdari\s+(supplier|pemasok|vendor|agen|toko)\b/i.test(t) ? 'Masuk' : 'Keluar';
	if (KATA_UTANG.test(t) && KATA_LUNAS.test(t)) {
		if (/^(saya|aku|kami|kita)\b|\bke\s+\S+|\b(supplier|pemasok|vendor|agen|distributor|koperasi)\b/i.test(t)) return 'Keluar';
		if (/\b(dari|terima|diterima|pembeli|pelanggan)\b/i.test(t)) return 'Masuk';
		if (/^(h?utang|kasbon|bon|piutang)\b.*\blunas\b/i.test(t)) return 'Masuk';
		// Ada nama di depan kata kerja → orang itu yang membayar; "bayar utang bu siti" bisa dua arti → tanya
		return /^(bayar|bayarin|membayar|lunasi|melunasi|pelunasan|pembayaran|nyicil|cicil|mencicil|cicilan)\b/i.test(t) ? null : 'Masuk';
	}
	if (/\b(ada\s+yang|ada\s+orang|orang|pelanggan|pembeli|customer)\s+(beli|membeli|borong|pesan|order)\b/i.test(t)) return 'Masuk';
	if (ORANG_BELANJA.test(t) || (ORANG_MEMBAYAR.test(t) && !BIAYA_UMUM.test(t))) return 'Masuk';
	const masuk = ARAH_MASUK.test(t);
	const keluar = ARAH_KELUAR.test(t) || UANG_DIPAKAI.test(t);
	// Keduanya ada → kata paling depan yang menentukan: "pendapatan sewa 1jt" masuk, "beli kopi buat dijual" keluar
	if (masuk && keluar && jumlahNominal(t) <= 1) {
		if (/^(pendapatan|pemasukan|omzet|omset|penghasilan|penjualan|hasil|terjual|laku|jual|uang\s+masuk)\b/i.test(t)) return 'Masuk';
		if (/^(pengeluaran|biaya|beli|belanja|bayar|uang\s+keluar|keluar|habis|ambil\s+uang|kulakan|restock|nyetok)\b/i.test(t)) return 'Keluar';
	}
	if (masuk === keluar) return !masuk && BIAYA_UMUM.test(t) ? 'Keluar' : null;
	return masuk ? 'Masuk' : 'Keluar';
}

/**
 * Tanggal yang tidak ada di kalender ("tanggal 40", "30 februari", "tgl 31/11"): jangan diam-diam dianggap hari ini.
 * @param {string} teks  sudah dinormalisasi
 * @returns {string | null}  tanggal yang salah itu
 */
export function tanggalMustahil(teks, sekarang = new Date()) {
	const t = String(teks || '').toLowerCase();
	const k = kalender(sekarang);
	const ada = (/** @type {number} */ d, /** @type {number} */ m0, /** @type {number} */ y) => d >= 1 && m0 >= 0 && m0 < 12 && d <= new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
	const nama = new RegExp(`\\b(?:tanggal\\s+)?(\\d{1,2})\\s+(${NAMA_BULAN.join('|')})\\b(?:\\s+(20\\d{2}))?`).exec(t);
	if (nama) return ada(Number(nama[1]), NAMA_BULAN.indexOf(nama[2]), nama[3] ? Number(nama[3]) : 2024) ? null : nama[0].replace(/^tanggal\s+/, '');
	const angka = /\btanggal\s+(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/.exec(t);
	if (angka) return ada(Number(angka[1]), Number(angka[2]) - 1, angka[3] ? Number(angka[3]) : 2024) ? null : angka[0].replace(/^tanggal\s+/, '');
	const saja = /\btanggal\s+(\d{1,3})\b(?!\s*(?:rb|ribu|k|jt|juta)\b|[.,]\d)/.exec(t);
	return saja && !ada(Number(saja[1]), 0, k.y) ? `tanggal ${saja[1]}` : null;
}

/**
 * Beberapa kejadian dalam satu pesan yang tidak bisa diperlakukan seragam: tanggalnya berbeda-beda ("kemarin beli
 * gula 24rb, hari ini beli teh 10rb") atau penjualan tanpa nominal digabung transaksi lain ("beli gula 24rb terus
 * jual es teh 3"). Tiap bagian dikembalikan utuh dengan tanggalnya; null bila bukan kasus ini.
 * @param {string} pesan  sudah dinormalisasi, tanggal masih ada
 * @param {string} tanggalUmum  YYYY-MM-DD untuk bagian tanpa tanggal
 * @param {Date} [sekarang]
 * @returns {{ teks: string, tanggal: string }[] | null}
 */
export function pecahKejadian(pesan, tanggalUmum, sekarang = new Date()) {
	const k = kalender(sekarang);
	const lengkap = (/** @type {string} */ x) => {
		const b = hapusTanggal(x);
		return jumlahNominal(b) > 0 || (JUAL_BARANG.test(b) && JUMLAH_BARANG.test(b));
	};
	const mentah = buangAwalan(String(pesan || '').trim()).split(/\s*(?:,(?!\d)|;|\n|\+|\b(?:dan|terus|trus|(?<!\b(?:hari|minggu|pekan|bulan|tahun)\s+(?:yang\s+)?)lalu|kemudian|sama|plus)\b)\s*/i).filter(Boolean).flatMap((x) => {
		// Tanpa pemisah: dipotong sebelum kata kerja hanya bila arahnya berlawanan ("beli gula 24rb jual es teh 3")
		const potong = x.split(/(?<=\S)\s+(?=(?:beli|belanja|jual|laku|terjual)\s+\S)/i);
		if (potong.length < 2) return [x];
		const arah = potong.map((y) => arahDariTeks(hapusTanggal(y)));
		return potong.every((y, i) => lengkap(y) && arah[i] && (i === 0 || arah[i] !== arah[i - 1])) ? potong : [x];
	});
	/** @type {string[]} */
	const bagian = [];
	let gantung = '';
	for (const x of mentah) {
		const isi = gantung ? `${gantung} ${x}` : x;
		if (lengkap(isi)) {
			bagian.push(isi);
			gantung = '';
		} else gantung = isi;
	}
	if (gantung && bagian.length) bagian[bagian.length - 1] += ` ${gantung}`;
	if (bagian.length < 2 || bagian.length > 10 || bagian.some((x) => jumlahNominal(hapusTanggal(x)) > 1)) return null;
	const tgl = bagian.map((x) => {
		const d = tanggalDariTeks(x, sekarang);
		if (d) return d <= k.hariIni ? d : null;
		return /\bkemarin\b/.test(x) ? k.kemarin : /\b(hari\s+ini|tadi|barusan|sekarang)\b/.test(x) ? k.hariIni : null;
	});
	// "jual 8 es teh, dibayar 50rb": pembayaran atas penjualan yang sama
	if (bagian.some((x, i) => i > 0 && /^(di)?bayar(nya)?\s+(rp\.?\s*)?\d|^(uang|duit)nya\b/i.test(x))) return null;
	const beda = new Set(tgl.filter(Boolean)).size > 1;
	const campur = bagian.some((x) => jumlahNominal(hapusTanggal(x)) === 0) && bagian.some((x) => jumlahNominal(hapusTanggal(x)) === 1);
	if (!beda && !campur) return null;
	// "uang masuk 72rb, jual 8 indomie": nominal dan barangnya satu kejadian yang sama
	if (campur && bagian.some((x) => /^((halo|hai|kak|bang|min|gan|mas|mbak|bos|sis|bro)\s+)*(ada\s+)?(uang\s+masuk|pemasukan|pendapatan|omzet|omset|dapat|terima|total|masuk)\s*:?\s*(rp\.?\s*)?\d[\d.,]*\s*(rb|ribu|k|jt|juta)?(\s*rupiah)?$/i.test(intiKalimat(x).replace(new RegExp(`\\b(?:bayar\\s+)?${CARA_BAYAR}\\b`, 'g'), ' ').trim()))) return null;
	/** @type {{ teks: string, tanggal: string }[]} */
	const hasil = [];
	/** @type {'Masuk' | 'Keluar' | null} */
	let arahLalu = null;
	let tglLalu = beda ? /** @type {string} */ (tgl.find(Boolean)) : tanggalUmum;
	for (const [i, x] of bagian.entries()) {
		const isi = hapusTanggal(x).trim();
		/** @type {'Masuk' | 'Keluar' | null} */
		const arah = arahDariTeks(isi) ?? (KATA_TRANSAKSI.test(isi) ? null : arahLalu);
		if (!arah) return null;
		if (beda && tgl[i]) tglLalu = /** @type {string} */ (tgl[i]);
		hasil.push({ teks: arahDariTeks(isi) ? isi : `${arah === 'Masuk' ? 'jual' : 'beli'} ${isi}`, tanggal: tglLalu });
		arahLalu = arah;
	}
	return hasil;
}

/**
 * Pecah "beli gula 50rb, es batu 20rb dan terjual kopi 100rb" menjadi satu kalimat per transaksi, arahnya sudah
 * pasti. null bila ada bagian yang tidak jelas (biar model atau pengguna yang memutuskan).
 * @param {string} teks  tanpa ungkapan tanggal
 * @returns {{ teks: string, arah: 'Masuk' | 'Keluar' }[] | null}
 */
export function pecahTransaksi(teks) {
	if (/\b(kembali(an)?|kurang|diskon|potongan|total(nya)?|sisa(nya)?|dp|masing-?masing|modal(nya)?|untung(nya)?|bukan|eh|salah|potong|dipotong)\b/i.test(teks)) return null;
	const potong = buangAwalan(String(teks || '').trim()).split(/\s*(?:,(?!\d)|;|\n|\+|\b(?:dan|terus|trus|lalu|kemudian|sama|plus)\b)\s*/i).filter(Boolean);
	/** @type {string[]} */
	const bagian = [];
	let gantung = '';
	for (const x of potong) {
		const isi = gantung ? `${gantung} ${x}` : x;
		if (jumlahNominal(isi) === 0) gantung = isi;
		else {
			bagian.push(isi);
			gantung = '';
		}
	}
	// "gula 50rb es batu 20rb plastik 5rb": tanpa pemisah, dipotong sesudah tiap nominal bila lanjutannya nama barang
	const SAMBUNG = new RegExp(`(${UANG})\\s+(?!(?:dari|untuk|buat|ke|di|dengan|pakai|pake|via|per|total|jadi|yang|kemarin|tadi|hari|tanggal|tunai|cash|transfer|qris|bayar\\s+(?:tunai|cash|qris|transfer)|lunas|seharga|harga)\\b)(?=[a-z])`, 'gi');
	for (let i = bagian.length - 1; i >= 0; i--) {
		if (jumlahNominal(bagian[i]) < 2 || gantung) continue;
		const pecahan = bagian[i].replace(SAMBUNG, '$1\u0000').split('\u0000');
		if (pecahan.every((x) => jumlahNominal(x) === 1)) bagian.splice(i, 1, ...pecahan);
	}
	if (gantung && bagian.length) bagian[bagian.length - 1] += ` ${gantung}`;
	if (bagian.length < 2 || bagian.length > 10 || bagian.some((x) => jumlahNominal(x) !== 1)) return null;
	/** @type {{ teks: string, arah: 'Masuk' | 'Keluar' }[]} */
	const hasil = [];
	for (const x of bagian) {
		const adaKerja = KATA_TRANSAKSI.test(x);
		const arah = arahDariTeks(x) ?? (adaKerja ? null : (hasil[hasil.length - 1]?.arah ?? null));
		if (!arah) return null;
		hasil.push({ teks: x.trim(), arah });
	}
	return hasil;
}

/** "bayar utang bu siti 50rb": siapa yang membayar tidak jelas → tanyakan. @param {string} teks */
export function arahMeragukan(teks) {
	const tanpaCara = String(teks || '').replace(DIBAYAR_VIA, ' ');
	if (tanpaCara !== teks && arahDariTeks(tanpaCara)) teks = tanpaCara;
	const t = String(teks || '');
	// Bukan transaksi kas biasa atau siapa yang membayar tidak jelas → tanya dulu
	if (/\bditanggung\b|\bpotong(an)?\s+gaji\b|^(?:total\s+\d|(?:bayar\s+)?(?:pakai\s+)?uang\s+(?:rp\.?\s*)?\d).*\bbeli\b|^(uang\s+)?(kurang|lebih)\s+bayar\b|\b(voucher|kupon)\b(?!\s+(wifi|listrik|game|internet))|\bretur\b.*\bke\s+(supplier|pemasok|agen|toko|vendor)\b|\b(beli|belanja)\b.*\b(retur|diretur|dikembalikan)\b/i.test(t)) return true;
	if (new RegExp(`^${ORANG}\\s+\\S+\\s+(balikin|kembalikan|mengembalikan|ngembaliin)\\b`, 'i').test(t)) return true;
	if (/\b(beli|membeli|belanja|kulakan)\b/i.test(t) && /\b(kredit|tempo|dicicil|nyicil|paylater|bayar\s+nanti)\b/i.test(t) && !/\b(bayar|dp|cicilan|angsuran)\b(?!\s+nanti)/i.test(t)) return true;
	return !arahDariTeks(t) && ((ARAH_MASUK.test(intiKalimat(t)) && ARAH_KELUAR.test(intiKalimat(t))) || /\b(transfer|tf|trf|setor|setoran|tarik|kirim|dp|titip)\b/i.test(t) || (KATA_UTANG.test(t) && KATA_LUNAS.test(t)));
}

/**
 * Jumlah nominal uang dalam kalimat ("beli gula 50rb dan es batu 20rb" → 2).
 * @param {string} teks
 */
export function jumlahNominal(teks) {
	const cocok = hapusTanggal(String(teks || '')).match(/(rp\.?\s*\d[\d.,]*|\d[\d.,]*\s*(rb|ribu|k|jt|juta)\b|\b\d{1,3}(\.\d{3})+\b|\b\d{4,}\b)/gi);
	return cocok ? cocok.length : 0;
}

/**
 * Perintah memori ("ingat bahwa …", "simpan preferensi …"). "catat …" hanya memori bila jelas
 * menyebut memori/preferensi — "catat pengeluaran listrik 200rb" adalah transaksi.
 * @param {string} teks
 * @returns {string | null} fakta yang diminta disimpan
 */
export function perintahIngat(teks) {
	const t = String(teks || '').trim();
	const m = t.match(/^(?:tolong\s+)?(?:ingat(?:kan|lah)?(?:\s+ya)?|(?:catat|simpan)\s+(?:memori|preferensi|fakta|bahwa))\s*(?:memori|bahwa|fakta|preferensi)?\s*[:,-]?\s*(.+)/i);
	if (!m) return null;
	// "ingatkan saya bayar listrik 200rb" tetap bukan memori angka; biar penjaga di aiMemory yang menolak
	return m[1].trim() || null;
}

// ─── Periode waktu ──────────────────────────────────────────────────────────

const NAMA_BULAN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
const SINGKAT_BULAN = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
const LABEL_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** @param {number} y @param {number} m0 @param {number} d */
const tgl = (y, m0, d) => new Date(Date.UTC(y, m0, d)).toISOString().slice(0, 10);

/**
 * Tutup angka jam ("pukul 11 bulan lalu" bukan "11 bulan lalu") dan "per hari minggu lalu" (pekan lalu, bukan hari
 * Minggu). Panjang teks tetap supaya posisi tanggal tidak bergeser.
 * @param {string} t
 */
const tutupJam = (t) =>
	t
		.replace(/\b(jam|pukul)(\s+)(\d{1,2}(?:[.:]\d{2})?)(?![\d/-])/g, (_x, a, b, c) => a + b + '#'.repeat(c.length))
		.replace(/\b(per|tiap|setiap)(\s+)hari(?=\s+minggu\s+(?:ini|lalu|kemarin)\b)/g, (_x, a, b) => `${a}${b}harx`);
const POLA_NAMA_BULAN = [...NAMA_BULAN, ...SINGKAT_BULAN].join('|');

/**
 * Tanggal tunggal yang disebut di kalimat: "tanggal 11", "11 november 2026", "11 nov", "11/11/2026",
 * "2026-11-11", "3 hari lalu". Tanpa tahun → tahun berjalan (mundur setahun bila jatuh di masa depan);
 * "tanggal 11" saja → bulan berjalan (mundur sebulan bila tanggalnya belum lewat).
 * @param {string} teks
 * @param {Date} [sekarang]
 * @returns {{ pos: number, panjang: number, tanggal: string }[]}
 */
export function tanggalTerdeteksi(teks, sekarang = new Date()) {
	const t = tutupJam(String(teks || '').toLowerCase());
	const k = kalender(sekarang);
	/** @type {{ pos: number, panjang: number, tanggal: string }[]} */
	const hasil = [];
	const terpakai = (/** @type {number} */ a, /** @type {number} */ b) => hasil.some((h) => a < h.pos + h.panjang && b > h.pos);
	/** @param {number} y @param {number} m0 @param {number} d @param {boolean} tahunTegas */
	const sah = (y, m0, d, tahunTegas) => {
		if (m0 < 0 || m0 > 11 || d < 1 || d > 31) return null;
		let hasilTgl = tgl(y, m0, d);
		if (Number(hasilTgl.slice(8)) !== d) return null; // 31 Feb dsb.
		if (!tahunTegas && hasilTgl > k.hariIni) hasilTgl = tgl(y - 1, m0, d);
		return hasilTgl;
	};
	/** @param {RegExp} pola @param {(m: RegExpExecArray) => string | null} buat */
	const cari = (pola, buat) => {
		const re = new RegExp(pola.source, 'gi');
		let m;
		while ((m = re.exec(t))) {
			if (terpakai(m.index, m.index + m[0].length)) continue;
			const d = buat(m);
			if (d) hasil.push({ pos: m.index, panjang: m[0].length, tanggal: d });
		}
	};
	const bulanKe = (/** @type {string} */ x) => {
		const i = NAMA_BULAN.indexOf(x);
		return i >= 0 ? i : SINGKAT_BULAN.indexOf(x);
	};
	// 2026-11-11
	cari(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/, (m) => sah(Number(m[1]), Number(m[2]) - 1, Number(m[3]), true));
	// (tanggal) 11 november (2026)
	cari(new RegExp(`(?:\\b(?:tanggal|tgl\\.?)\\s*)?\\b(\\d{1,2})\\s+(${POLA_NAMA_BULAN})\\b(?:\\s+(20\\d{2}))?`), (m) =>
		sah(m[3] ? Number(m[3]) : k.y, bulanKe(m[2]), Number(m[1]), Boolean(m[3]))
	);
	// 11/11/2026, 11-11-26, (tgl) 11/11 — tanpa tahun wajib dua digit atau diawali "tanggal" (hindari "1/2 kg")
	cari(/(?:\b(tanggal|tgl\.?)\s*)?\b(\d{1,2})[/-](\d{1,2})(?:[/-](20\d{2}|\d{2}))?\b/, (m) => {
		// "beli gula 20rb 5/11" di ujung kalimat = 5 November, kecuali pecahan ukuran (1/2, 3/4)
		const ujung = m[0].includes('/') && /^\s*(?:$|,|(?:(?:di)?bayar(?:nya)?\s+)?(?:(?:pakai|pake|via|lewat)\s+)?(?:qris|transfer|tf|tunai|cash|gopay|ovo|dana|debit)\s*$)/.test(t.slice(m.index + m[0].length)) && /\d|\b(omzet|omset|pengeluaran|pemasukan|penjualan|untung|laba)\b/.test(t.slice(0, m.index)) && !/^(1\/[2-8]|2\/3|3\/4)$/.test(m[0].trim());
		if (!m[4] && !m[1] && !ujung && (m[2].length < 2 || m[3].length < 2)) return null;
		// "telur 10-12 butir": kisaran jumlah, bukan 10 Desember
		if (!m[4] && !m[1] && m[0].includes('-') && /^\s*(butir|kg|kilo|biji|buah|pcs|gelas|cup|porsi|bungkus|botol|liter|ons|gram|gr|ekor|ikat|orang|lembar|dus|pak|pack|karung|menit|jam(?!\s+berapa)|hari|minggu|bulan|rb|ribu|k|jt|juta)\b/.test(t.slice(m.index + m[0].length))) return null;
		const y = m[4] ? (m[4].length === 2 ? 2000 + Number(m[4]) : Number(m[4])) : k.y;
		return sah(y, Number(m[3]) - 1, Number(m[2]), Boolean(m[4]));
	});
	// "pas natal", "waktu tahun baru" (bukan "hiasan natal")
	cari(/\b(?:pas|waktu|saat|hari|malam)\s+(natal|tahun\s+baru)\b/, (m) => (m[1] === 'natal' ? sah(k.y, 11, 25, false) : sah(k.y, 0, 1, false)));
	// tanggal 5 bulan lalu / bulan ini
	cari(/\b(?:tanggal|tgl\.?)\s*(\d{1,2})\s+(?:bulan|bln)\s+(lalu|kemarin|ini)\b/, (m) => {
		const hasilTgl = tgl(k.y, k.m0 - (m[2] === 'ini' ? 0 : 1), Number(m[1]));
		return Number(hasilTgl.slice(8)) === Number(m[1]) ? hasilTgl : null;
	});
	// tanggal 11 (bulan berjalan)
	cari(/\b(?:tanggal|tgl\.?)\s*(\d{1,2})\b(?!\s*(?:hari|bulan|jam(?!\s+berapa)|x|kali))/, (m) => {
		const d = Number(m[1]);
		if (d < 1 || d > 31) return null;
		let hasilTgl = tgl(k.y, k.m0, d);
		if (d > k.d) hasilTgl = tgl(k.y, k.m0 - 1, d);
		return Number(hasilTgl.slice(8)) === d ? hasilTgl : null;
	});
	// 3 hari lalu / 2 hari yang lalu / kemarin lusa
	cari(/\b(\d{1,2})\s*hari\s*(?:yang\s*)?(?:lalu|kemarin|sebelumnya)\b/, (m) => tgl(k.y, k.m0, k.d - Number(m[1])));
	cari(/\bkemarin\s+lusa\b/, () => tgl(k.y, k.m0, k.d - 2));
	// "hari rabu kemarin", "sabtu lalu", "jumat minggu lalu" → tanggalnya. "minggu" hanya dianggap hari bila
	// diawali "hari". Hari yang akan datang atau kebiasaan ("tiap senin") bukan tanggal.
	cari(/\b(hari\s+)?(senin|selasa|rabu|kamis|jum'?at|sabtu|minggu)\b(?:\s+((?:minggu|pekan)\s+(?:lalu|kemarin)|kemarin|lalu|ini|yang\s+lalu|depan))?/, (m) => {
		if (m[2] === 'minggu' && !m[1]) return null;
		if (m[3] === 'depan' || /\b(tiap|setiap|besok|nanti|biasanya|rata-rata)\s*$/.test(t.slice(0, m.index))) return null;
		const ke = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'].indexOf(m[2].replace("'", ''));
		const kini = (k.hariKe + 6) % 7;
		if (/^(minggu|pekan)/.test(m[3] || '')) return tgl(k.y, k.m0, k.d - kini - 7 + ke);
		const mundur = (kini - ke + 7) % 7;
		return tgl(k.y, k.m0, k.d - (mundur === 0 && /lalu|kemarin/.test(m[3] || '') ? 7 : mundur));
	});
	return hasil.sort((a, b) => a.pos - b.pos);
}

/**
 * Rentang tanggal: "tanggal 3 sampai 9", "1-10 desember", "28 nov s/d 3 des", "antara tanggal 5 dan 9",
 * "sejak tanggal 5". Akhir eksklusif dan tidak melewati hari ini.
 * @param {string} teks  huruf kecil
 * @param {ReturnType<typeof kalender>} k
 * @returns {{ pos: number, panjang: number, p: Periode } | null}
 */
function rentangTanggal(teks, k) {
	const B = `(?:\\s+(${POLA_NAMA_BULAN}))?(?:\\s+(20\\d{2}))?`;
	const T = '(?:(tanggal|tgl\\.?)\\s*)?';
	const m = new RegExp(`(\\bantara\\s+)?${T}\\b(\\d{1,2})${B}\\s*(-|–|s\\/d|sd|s\\.d\\.?|sampai(?:\\s+dengan)?|sampe|smp|hingga|ke|dan)\\s*${T}(\\d{1,2})${B}\\b(?![-/]\\d)`, 'i').exec(teks);
	const bulan = (/** @type {string | undefined} */ x) => (x ? (NAMA_BULAN.indexOf(x) >= 0 ? NAMA_BULAN.indexOf(x) : SINGKAT_BULAN.indexOf(x)) : -1);
	const label = (/** @type {string} */ a, /** @type {string} */ b) => {
		const f = (/** @type {string} */ x) => `${Number(x.slice(8))} ${LABEL_BULAN[Number(x.slice(5, 7)) - 1]}`;
		return `tanggal ${f(a)} – ${f(b)} ${b.slice(0, 4)}`;
	};
	if (m && (m[2] || m[7] || m[4] || m[9]) && (m[6] !== 'dan' || m[1])) {
		const a = Number(m[3]);
		const b = Number(m[8]);
		if (a >= 1 && a <= 31 && b >= 1 && b <= 31) {
			let mb = bulan(m[9]) >= 0 ? bulan(m[9]) : bulan(m[4]) >= 0 ? bulan(m[4]) : k.m0;
			let y = Number(m[10] || m[5]) || k.y;
			let ma = bulan(m[4]) >= 0 ? bulan(m[4]) : b < a ? mb - 1 : mb;
			const adaBulan = bulan(m[4]) >= 0 || bulan(m[9]) >= 0;
			// Mulainya belum lewat → yang dimaksud bulan (atau tahun) sebelumnya
			if (!m[10] && !m[5] && tgl(y, ma, a) > k.hariIni) {
				if (adaBulan) y -= 1;
				else {
					ma -= 1;
					mb -= 1;
				}
			}
			const mulai = tgl(ma > mb ? y - 1 : y, ma, a);
			const batas = tgl(y, mb, b);
			const akhir = batas > k.hariIni ? k.hariIni : batas;
			if (mulai <= akhir) {
				const [ay, am, ad] = akhir.split('-').map(Number);
				return { pos: m.index, panjang: m[0].length, p: { label: label(mulai, akhir), mulai, akhir: tgl(ay, am - 1, ad + 1) } };
			}
		}
	}
	const s = /\b(sejak|mulai|dari)\s+/.exec(teks);
	if (s) {
		const d = tanggalTerdeteksi(teks, new Date(Date.parse(`${k.hariIni}T${k.jam}:00Z`) - WIB_MS)).find((x) => x.pos === s.index + s[0].length);
		if (d) return { pos: s.index, panjang: s[0].length + d.panjang, p: { label: label(d.tanggal, k.hariIni), mulai: d.tanggal, akhir: k.besok } };
	}
	return null;
}

/**
 * Tanggal pertama yang disebut (untuk tanggal transaksi), atau null.
 * @param {string} teks
 * @param {Date} [sekarang]
 */
export function tanggalDariTeks(teks, sekarang = new Date()) {
	return tanggalTerdeteksi(teks, sekarang)[0]?.tanggal ?? null;
}

/**
 * Buang ungkapan tanggal (dan "november 2026", "tahun 2026") supaya angka tanggal/tahun tidak terbaca
 * sebagai nominal uang atau jumlah barang.
 * @param {string} teks
 */
export function hapusTanggal(teks) {
	let t = String(teks || '');
	const posisi = tanggalTerdeteksi(t);
	for (const p of [...posisi].reverse()) t = t.slice(0, p.pos) + ' ' + t.slice(p.pos + p.panjang);
	return (t
		.replace(new RegExp(`\\b(${POLA_NAMA_BULAN})\\s+20\\d{2}\\b`, 'gi'), ' ')
		.replace(/\b(tahun|thn)\s+20\d{2}\b/gi, ' ')
		.replace(/\b(tanggal|tgl\.?)\b/gi, ' ')
		.replace(/\s{2,}/g, ' ')
		.trim())
		.replace(/\b(?:jam|pukul)\s+\d{1,2}(?:[.:]\d{2})?(?:\s+(?:pagi|siang|sore|malam))?(?!\s*(?:rb|ribu|k|jt|juta)\b)/gi, ' ')
		.replace(/\s{2,}/g, ' ')
		.trim();
}

/**
 * Kalender WIB dari sebuah waktu.
 * @param {Date} [sekarang]
 */
export function kalender(sekarang = new Date()) {
	const w = new Date(sekarang.getTime() + WIB_MS);
	const y = w.getUTCFullYear();
	const m0 = w.getUTCMonth();
	const d = w.getUTCDate();
	const hariIni = tgl(y, m0, d);
	const besok = tgl(y, m0, d + 1);
	const kemarin = tgl(y, m0, d - 1);
	const senin = tgl(y, m0, d - ((w.getUTCDay() + 6) % 7));
	return { y, m0, d, hariIni, besok, kemarin, senin, awalBulan: tgl(y, m0, 1), jam: w.toISOString().slice(11, 16), hariKe: w.getUTCDay() };
}

/** @typedef {{ label: string, mulai: string, akhir: string }} Periode  — akhir eksklusif, format YYYY-MM-DD */

/** Batas bawah untuk "selama ini": sebelum ada data apa pun. */
export const AWAL_CATATAN = '2015-01-01';

/**
 * Periode waktu yang disebut dalam pesan (bisa lebih dari satu untuk perbandingan).
 * @param {string} teks
 * @param {Date} [sekarang]
 * @returns {Periode[]}
 */
export function periodeDariTeks(teks, sekarang = new Date()) {
	return bacaPeriode(teks, sekarang).periode;
}

/**
 * Kalimat tanpa keterangan waktunya: "pengeluaran listrik bulan lalu" → "pengeluaran listrik".
 * @param {string} teks
 * @param {Date} [sekarang]
 */
export const tanpaPeriode = (teks, sekarang = new Date()) => bacaPeriode(teks, sekarang).sisa.replace(/\s{2,}/g, ' ').trim();

/**
 * @param {string} teks
 * @param {Date} sekarang
 * @returns {{ periode: Periode[], sisa: string }}
 */
function bacaPeriode(teks, sekarang) {
	const asli = tutupJam(String(teks || '').toLowerCase());
	const k = kalender(sekarang);
	/** @type {{ pos: number, p: Periode }[]} */
	const ketemu = [];
	// Tanggal tunggal ("tanggal 11", "11 november 2026") → periode satu hari; teksnya ditutup supaya
	// "november 2026" di dalamnya tidak ikut terbaca sebagai periode sebulan penuh.
	let t = asli;
	const rentang = rentangTanggal(asli, k);
	if (rentang) {
		ketemu.push({ pos: rentang.pos, p: rentang.p });
		t = t.slice(0, rentang.pos) + ' '.repeat(rentang.panjang) + t.slice(rentang.pos + rentang.panjang);
	}
	for (const d of tanggalTerdeteksi(t, sekarang)) {
		const [y, mo, dd] = d.tanggal.split('-').map(Number);
		ketemu.push({ pos: d.pos, p: { label: `tanggal ${dd} ${LABEL_BULAN[mo - 1]} ${y}`, mulai: d.tanggal, akhir: tgl(y, mo - 1, dd + 1) } });
		t = t.slice(0, d.pos) + ' '.repeat(d.panjang) + t.slice(d.pos + d.panjang);
	}
	let sisa = t;
	/** @param {RegExp} pola @param {(m: RegExpExecArray) => Periode | null} buat */
	const cari = (pola, buat) => {
		const re = new RegExp(pola.source, 'gi');
		let m;
		while ((m = re.exec(t))) {
			const p = buat(m);
			if (!p) continue;
			ketemu.push({ pos: m.index, p });
			sisa = sisa.slice(0, m.index) + ' '.repeat(m[0].length) + sisa.slice(m.index + m[0].length);
		}
	};

	cari(/\bhari\s+ini\b|\bhr\s+ini\b|\btadi\b/, () => ({ label: `hari ini (${k.hariIni})`, mulai: k.hariIni, akhir: k.besok }));
	cari(/(?<!(?:minggu|pekan|bulan|tahun)\s)\b(kemarin|kmrn|kemaren)\b/, () => ({ label: `kemarin (${k.kemarin})`, mulai: k.kemarin, akhir: k.hariIni }));
	cari(/\bminggu\s+ini\b|\bpekan\s+ini\b/, () => ({ label: `minggu ini (${k.senin} s/d ${k.hariIni})`, mulai: k.senin, akhir: k.besok }));
	// "2 minggu lalu" = satu minggu penuh, dua minggu yang lalu; "3 bulan lalu" = bulan itu
	cari(/\b(\d{1,2})\s*(minggu|pekan|bulan)\s+(?:yang\s+)?lalu\b/, (m) => {
		const n = Number(m[1]);
		if (n < 1) return null;
		if (m[2] === 'bulan') {
			const a = tgl(k.y, k.m0 - n, 1);
			return { label: `${LABEL_BULAN[Number(a.slice(5, 7)) - 1]} ${a.slice(0, 4)}`, mulai: a, akhir: tgl(k.y, k.m0 - n + 1, 1) };
		}
		const senin = Number(k.senin.slice(8));
		const [y, mo] = k.senin.split('-').map(Number);
		const a = tgl(y, mo - 1, senin - 7 * n);
		return { label: `${n} minggu lalu`, mulai: a, akhir: tgl(y, mo - 1, senin - 7 * (n - 1)) };
	});
	cari(/(?<!\d\s*)\bminggu\s+(lalu|kemarin)\b|(?<!\d\s*)\bpekan\s+(lalu|kemarin)\b/, () => {
		const a = tgl(k.y, k.m0, Number(k.senin.slice(8)) - 7);
		return { label: `minggu lalu (${a} s/d ${tgl(k.y, k.m0, Number(k.senin.slice(8)) - 1)})`, mulai: a, akhir: k.senin };
	});
	cari(/\b(\d{1,3})\s*hari\s*(terakhir|belakangan|ke\s*belakang)\b/, (m) => {
		const n = Math.min(Math.max(Number(m[1]), 1), 366);
		const a = tgl(k.y, k.m0, k.d - (n - 1));
		return { label: `${n} hari terakhir (${a} s/d ${k.hariIni})`, mulai: a, akhir: k.besok };
	});
	cari(/\b(seminggu|sepekan)(\s*(terakhir|belakangan|ini))?\b/, () => ({ label: `7 hari terakhir (${tgl(k.y, k.m0, k.d - 6)} s/d ${k.hariIni})`, mulai: tgl(k.y, k.m0, k.d - 6), akhir: k.besok }));
	cari(/\bsebulan(\s*(terakhir|belakangan|ini))?\b/, () => ({ label: `30 hari terakhir (${tgl(k.y, k.m0, k.d - 29)} s/d ${k.hariIni})`, mulai: tgl(k.y, k.m0, k.d - 29), akhir: k.besok }));
	cari(/\bbulan\s+ini\b|\bbln\s+ini\b/, () => ({ label: `bulan ini (${LABEL_BULAN[k.m0]} ${k.y}, s/d ${k.hariIni})`, mulai: k.awalBulan, akhir: k.besok }));
	cari(/(?<!\d\s*)\bbulan\s+(lalu|kemarin|sebelumnya)\b|\bbln\s+lalu\b/, () => {
		const a = tgl(k.y, k.m0 - 1, 1);
		const d = new Date(`${a}T00:00:00Z`);
		return { label: `bulan lalu (${LABEL_BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()})`, mulai: a, akhir: k.awalBulan };
	});
	cari(/\b(\d{1,2})\s*bulan\s*(terakhir|belakangan)\b/, (m) => {
		const n = Math.min(Math.max(Number(m[1]), 1), 24);
		const a = tgl(k.y, k.m0 - (n - 1), 1);
		return { label: `${n} bulan terakhir (${a} s/d ${k.hariIni})`, mulai: a, akhir: k.besok };
	});
	cari(/\b(\d{1,2})\s*(?:minggu|pekan)\s*(terakhir|belakangan|ke\s*belakang)\b/, (m) => {
		const n = Math.min(Math.max(Number(m[1]), 1), 52);
		const a = tgl(k.y, k.m0, k.d - (n * 7 - 1));
		return { label: `${n} minggu terakhir (${a} s/d ${k.hariIni})`, mulai: a, akhir: k.besok };
	});
	cari(/\bsetahun(\s*(terakhir|belakangan|ini))?\b/, () => ({ label: `12 bulan terakhir (${tgl(k.y - 1, k.m0, k.d + 1)} s/d ${k.hariIni})`, mulai: tgl(k.y - 1, k.m0, k.d + 1), akhir: k.besok }));
	cari(/\b(semester|kuartal|triwulan)\s+(ini|lalu)\b/, (m) => {
		const n = m[1] === 'semester' ? 6 : 3;
		const awal = Math.floor(k.m0 / n) * n - (m[2] === 'lalu' ? n : 0);
		return { label: `${m[1]} ${m[2]}`, mulai: tgl(k.y, awal, 1), akhir: m[2] === 'ini' ? k.besok : tgl(k.y, awal + n, 1) };
	});
	cari(new RegExp(`(?<!\\b(?:${[...NAMA_BULAN, ...SINGKAT_BULAN].join('|')})\\s)\\b(?:tahun|thn)\\s+(20\\d{2})\\b`), (m) => {
		const y = Number(m[1]);
		return y > k.y ? null : { label: `tahun ${y}`, mulai: tgl(y, 0, 1), akhir: y === k.y ? k.besok : tgl(y + 1, 0, 1) };
	});
	cari(/\b(selama\s+ini|sepanjang\s+(?:masa|waktu)|total\s+semua(nya)?|(secara\s+)?keseluruhan|(sejak|dari)\s+awal(?!\s+(bulan|minggu|tahun|desember|januari))(\s+(buka|jualan|usaha))?)\b/, () => ({ label: 'sejak awal mencatat', mulai: AWAL_CATATAN, akhir: k.besok }));
	// "weekend" = Sabtu–Minggu terakhir (atau yang sedang berjalan)
	cari(/\b(?:weekend|akhir\s+pekan)(?:\s+(ini|lalu|kemarin))?\b/, (m) => {
		const sabtu = geserHari(k.senin, k.hariKe === 6 || k.hariKe === 0 ? (m[1] === 'lalu' || m[1] === 'kemarin' ? -2 : 5) : -2);
		return { label: `akhir pekan (${sabtu})`, mulai: sabtu, akhir: geserHari(sabtu, 2) };
	});
	// "desember tahun lalu" = Desember tahun lalu, bukan dua periode
	cari(new RegExp(`\\b(${[...NAMA_BULAN, ...SINGKAT_BULAN].join('|')})\\s+(?:tahun|thn)\\s+(?:lalu|kemarin)\\b`), (m) => {
		let i = NAMA_BULAN.indexOf(m[1]);
		if (i === -1) i = SINGKAT_BULAN.indexOf(m[1]);
		t = t.slice(0, m.index) + ' '.repeat(m[0].length) + t.slice(m.index + m[0].length);
		return { label: `${LABEL_BULAN[i]} ${k.y - 1}`, mulai: tgl(k.y - 1, i, 1), akhir: tgl(k.y - 1, i + 1, 1) };
	});
	cari(/\btahun\s+ini\b|\bthn\s+ini\b/, () => ({ label: `tahun ini (${k.y})`, mulai: tgl(k.y, 0, 1), akhir: k.besok }));
	cari(/\b(?:tahun|thn)\s+(?:lalu|kemarin)\b/, () => ({ label: `tahun lalu (${k.y - 1})`, mulai: tgl(k.y - 1, 0, 1), akhir: tgl(k.y, 0, 1) }));
	const polaBulan = new RegExp(`\\b(${[...NAMA_BULAN, ...SINGKAT_BULAN.filter((s) => s !== 'mei')].join('|')})\\b(?:\\s+(?:(?:tahun|thn)\\s+)?(20\\d{2}))?`);
	cari(polaBulan, (m) => {
		let i = NAMA_BULAN.indexOf(m[1]);
		if (i === -1) i = SINGKAT_BULAN.indexOf(m[1]);
		if (i === -1) return null;
		// "sep" / "jan" sebagai kata biasa jarang; tetap butuh konteks angka/omzet — diterima apa adanya
		let y = m[2] ? Number(m[2]) : k.y;
		if (!m[2] && i > k.m0) y -= 1; // "Desember" saat November → Desember tahun lalu
		return { label: `${LABEL_BULAN[i]} ${y}`, mulai: tgl(y, i, 1), akhir: tgl(y, i + 1, 1) };
	});

	ketemu.sort((a, b) => a.pos - b.pos);
	/** @type {Periode[]} */
	const unik = [];
	for (const { p } of ketemu) if (!unik.some((u) => u.mulai === p.mulai && u.akhir === p.akhir)) unik.push(p);
	return { periode: unik.slice(0, 3), sisa };
}

// ─── Periode pembanding ─

/** @param {string} ymd @param {number} n */
export const geserHari = (ymd, n) => new Date(Date.parse(ymd + 'T00:00:00Z') + n * 86_400_000).toISOString().slice(0, 10);
/** @param {string} a @param {string} b */
export const selisihHari = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000);

/**
 * Periode pembanding yang adil: bulan berjalan dibanding tanggal yang sama bulan lalu; periode lain
 * dibanding periode sepanjang itu tepat sebelumnya. Hari ini (belum selesai) tidak dibandingkan.
 * @param {{ mulai: string, akhir: string }} p
 * @param {{ hariIni: string }} kal
 * @returns {{ label: string, mulai: string, akhir: string } | null}
 */
export function periodeSebelumnya(p, kal) {
	const panjang = selisihHari(p.mulai, p.akhir);
	if (p.mulai === kal.hariIni) return null;
	if (p.mulai.endsWith('-01')) {
		const [y, m] = p.mulai.split('-').map(Number);
		const mulai = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
		const panjangBulanLalu = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
		return { label: 'periode yang sama bulan sebelumnya', mulai, akhir: geserHari(mulai, Math.min(panjang, panjangBulanLalu)) };
	}
	// Minggu berjalan / beberapa hari terakhir → hari yang sama minggu lalu
	if (panjang >= 2 && panjang <= 7) return { label: 'periode yang sama minggu lalu', mulai: geserHari(p.mulai, -7), akhir: geserHari(p.akhir, -7) };
	return { label: `${panjang} hari sebelumnya`, mulai: geserHari(p.mulai, -panjang), akhir: p.mulai };
}

/**
 * Untuk perbandingan yang adil, periode yang masih berjalan dipotong sampai kemarin (hari ini belum selesai).
 * Mengembalikan null bila periode hanya berisi hari ini.
 * @param {{ label: string, mulai: string, akhir: string }} p
 * @param {{ hariIni: string, besok: string }} kal
 * @returns {{ label: string, mulai: string, akhir: string } | null}
 */
export function hariPenuh(p, kal) {
	if (p.akhir !== kal.besok) return p;
	if (p.mulai >= kal.hariIni) return null;
	return { ...p, label: `${p.label} s/d kemarin`, akhir: kal.hariIni };
}

// ─── Riwayat percakapan ─────────────────────────────────────────────────────

/**
 * Rapikan riwayat dari klien: buang pesan saat ini yang ikut terkirim (web & Android menyertakannya →
 * dulu pertanyaan terkirim dua kali ke model), batasi jumlah & panjang, buang widget panjang.
 * @param {unknown} riwayat
 * @param {string} pesan
 * @param {{ maksPesan?: number, maksUser?: number, maksAsisten?: number }} [opsi]
 * @returns {{ role: 'user' | 'assistant', content: string }[]}
 */
export function rapikanRiwayat(riwayat, pesan, opsi = {}) {
	const { maksPesan = 6, maksUser = 300, maksAsisten = 280 } = opsi;
	const daftar = Array.isArray(riwayat) ? riwayat : [];
	/** @type {{ role: 'user' | 'assistant', content: string }[]} */
	const bersih = [];
	for (const h of daftar) {
		if (!h || typeof h !== 'object') continue;
		const role = /** @type {any} */ (h).role === 'user' ? 'user' : 'assistant';
		let isi = String(/** @type {any} */ (h).content ?? '').trim();
		if (!isi) continue;
		if (role === 'assistant') {
			isi = isi
				.replace(/:::[a-z]+\{[\s\S]*?\}:::/gi, '')
				.replace(/```[\s\S]*?```/g, '')
				.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
				.replace(/\n{2,}/g, '\n')
				.trim();
			if (isi.length > maksAsisten) isi = isi.slice(0, maksAsisten) + '…';
		} else if (isi.length > maksUser) isi = isi.slice(0, maksUser) + '…';
		if (isi) bersih.push({ role, content: isi });
	}
	// Pesan saat ini sudah dikirim terpisah
	const p = String(pesan || '').trim();
	while (bersih.length && bersih[bersih.length - 1].role === 'user' && bersih[bersih.length - 1].content.replace(/…$/, '') === p.slice(0, maksUser)) bersih.pop();
	// Jangan mulai dengan jawaban asisten yang terpotong konteksnya
	const hasil = bersih.slice(-maksPesan);
	while (hasil.length && hasil[0].role === 'assistant') hasil.shift();
	return hasil;
}

/**
 * Pertanyaan susulan pendek tanpa topik ("kenapa?", "kalau bulan lalu?", "yang kedua?") → pakai topik
 * pesan pengguna sebelumnya.
 * @param {string} pesan
 * @param {{ role: string, content: string }[]} riwayat  hasil rapikanRiwayat
 * @returns {string[]}
 */
export function topikSusulan(pesan, riwayat) {
	const t = String(pesan || '').trim();
	if (t.split(/\s+/).length > 8) return [];
	for (let i = riwayat.length - 1; i >= 0; i--) {
		if (riwayat[i].role !== 'user') continue;
		const tp = deteksiTopik(riwayat[i].content);
		if (tp.length) return tp;
	}
	return [];
}

// ─── Tautan halaman ─────────────────────────────────────────────────────────

/** Halaman unit yang benar-benar ada (relatif terhadap /finance/{slug}) beserta topiknya. */
export const HALAMAN_UNIT = [
	{ label: 'Dasbor', sub: '', topik: ['keuangan', 'tren'] },
	{ label: 'Catat Transaksi', sub: '/entry', topik: ['riwayat', 'keuangan'] },
	{ label: 'Riwayat Transaksi', sub: '/history', topik: ['riwayat', 'keuangan'] },
	{ label: 'Laporan Keuangan', sub: '/laporan', topik: ['keuangan', 'tren', 'akuntansi'] },
	{ label: 'Kasir', sub: '/pos', topik: ['kasir'] },
	{ label: 'Laporan Kasir', sub: '/pos/reports', topik: ['kasir', 'produk'] },
	{ label: 'Produk & Stok', sub: '/produk', topik: ['produk', 'gudang'] },
	{ label: 'Tambah Produk', sub: '/produk/add', topik: ['bantuan'] },
	{ label: 'Stok Opname', sub: '/produk/stok-opname', topik: ['gudang'] },
	{ label: 'Label Barcode', sub: '/produk/label', topik: ['produk'] },
	{ label: 'Shift Kasir', sub: '/pos/shift', topik: ['kasir'] },
	{ label: 'Voucher', sub: '/pos/voucher', topik: ['marketing'] },
	{ label: 'Tambah Karyawan', sub: '/hr/add', topik: ['bantuan'] },
	{ label: 'Absensi', sub: '/hr/absensi', topik: ['karyawan'] },
	{ label: 'Penggajian', sub: '/hr/payroll', topik: ['penggajian'] },
	{ label: 'Piutang', sub: '/piutang', topik: ['piutang'] },
	{ label: 'Hutang', sub: '/hutang', topik: ['piutang'] },
	{ label: 'Jurnal Umum', sub: '/jurnal-umum', topik: ['akuntansi'] },
	{ label: 'Buku Besar', sub: '/buku-besar', topik: ['akuntansi'] },
	{ label: 'Master Data', sub: '/master-data', topik: ['akuntansi', 'pajak', 'aset', 'anggaran', 'tutup_buku'] },
	{ label: 'Pengadaan', sub: '/pengadaan', topik: ['pengadaan'] },
	{ label: 'SDM', sub: '/hr', topik: ['karyawan', 'kpi', 'penggajian', 'approval'] },
	{ label: 'CRM', sub: '/crm', topik: ['pelanggan', 'sales', 'marketing'] },
	{ label: 'Layanan Pelanggan', sub: '/cs', topik: ['cs'] },
	{ label: 'Pengaturan Unit', sub: '/settings', topik: ['bantuan'] }
];

/**
 * Daftar halaman yang relevan dengan topik (hemat token: tidak semua halaman dikirim).
 * @param {string | null} slug
 * @param {string[]} topik
 * @param {number} [maks]
 */
export function halamanRelevan(slug, topik, maks = 4) {
	if (!slug) return [{ label: 'Pilih Unit Bisnis', path: '/finance' }];
	const INTI = ['', '/entry', '/history', '/laporan', '/pos', '/produk', '/produk/add', '/hr', '/hr/add', '/crm'];
	const semua = topik.includes('bantuan') ? HALAMAN_UNIT.filter((h) => INTI.includes(h.sub)) : HALAMAN_UNIT.filter((h) => h.topik.some((x) => topik.includes(x)));
	const pilih = (semua.length ? semua : HALAMAN_UNIT.slice(0, 3)).slice(0, topik.includes('bantuan') ? INTI.length : maks);
	return pilih.map((h) => ({ label: h.label, path: `/finance/${slug}${h.sub}` }));
}

/**
 * Hapus tautan internal yang tidak ada (model kadang mengarang URL) — teksnya tetap, tautannya dibuang.
 * Tautan eksternal (https://…) juga dibuang agar tidak mengarahkan pengguna ke situs tak dikenal.
 * @param {string} balasan
 * @param {string | null} slug
 */
export function saringTautan(balasan, slug) {
	const sah = new Set(['/finance', '/', '/help', '/settings', '/notification', ...(slug ? HALAMAN_UNIT.map((h) => `/finance/${slug}${h.sub}`) : [])]);
	return String(balasan || '').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (utuh, label, url) => {
		const path = String(url).split(/[?#]/)[0].replace(/\/$/, '') || '/';
		return sah.has(path) ? utuh : label;
	});
}

/**
 * Label hari Indonesia.
 * @param {number} i  0 = Minggu
 */
export const namaHari = (i) => ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][i] || '';
