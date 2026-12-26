/**
 * Akun untuk pengeluaran dari kata di kalimatnya ("beli gula 20rb" → HPP/bahan, "bayar listrik" → beban listrik).
 * Aturan dulu; hanya barang yang tidak dikenali yang ditanyakan ke model (lihat pilihAkunAI di aiTransaksi.js),
 * dan jawabannya disimpan supaya barang yang sama tidak ditanyakan lagi.
 *
 * @typedef {{ id: number, namaAkun: string, tipeAkun: string, deskripsi?: string | null }} Akun
 */

const BAHAN = 'gula|teh|kopi|susu|sirup|es\\s+batu|es\\s+kristal|air\\s+(?:galon|mineral|isi\\s+ulang)|galon|jeruk|lemon|leci|cincau|boba|topping|coklat|cokelat|keju|mentega|margarin|tepung|terigu|telur|telor|beras|ketan|minyak|bumbu|garam|merica|lada|kecap|saos|saus|sambal|cabai|cabe|bawang|tomat|sayur|sayuran|timun|kol|wortel|kentang|tahu|tempe|ayam|daging|sapi|ikan|udang|cumi|bakso|sosis|nugget|mie|mi|bihun|roti|santan|kelapa|kacang|buah|pisang|alpukat|mangga|kerupuk|krupuk|snack|jajanan|sembako|bubur|kaldu|penyedap|micin|vanili|ragi|jahe|bahan(?:\\s+(?:baku|masak|makanan|minuman|kue))?|barang\\s+dagangan?|dagangan|stok(?:\\s+barang)?|kulakan|restock|sparepart|suku\\s+cadang|oli\\s+jualan|kain|benang|semen|pasir|besi|cat|kayu|paku|pakan|pupuk|bibit|deterjen|detergen|pewangi|softener|shampo|sampo|obat|vitamin';
const kata = (/** @type {string} */ pola) => new RegExp(`\\b(?:${pola})\\b`, 'i');

/** [kata di kalimat, nama akun yang cocok (urut), nama akun yang harus dihindari] @type {[RegExp, RegExp[], RegExp?][]} */
const KELOMPOK = [
	// Bukan biaya atau tidak punya akun khusus di bagan bawaan: jenisnya jelas, tidak perlu ditanyakan ke model
	[kata('(?:bayar|lunasi|cicil|angsuran|pelunasan)\\s+(?:h?utang|cicilan|pinjaman)|h?utang'), [/hutang|utang/i]],
	[kata('refund|retur|pengembalian|kembalikan\\s+uang'), [/retur|refund|pengembalian/i]],
	[kata('(?:makan|minum|konsumsi|snack|jajan)\\s*(?:siang|malam|pagi|sore)?\\s*(?:karyawan|pegawai|staf|staff|kru|tim)|konsumsi'), [/konsumsi|kesejahteraan|uang\s+makan/i, /\bgaji\b/i, /upah/i]],
	[kata('iuran|retribusi|keamanan|kebersihan|sampah|pajak|izin|perizinan|sumbangan|donasi|denda'), [/pajak|perizinan|retribusi|iuran/i, /administrasi\s*(?:&|dan)\s*umum|umum|\blain/i]],
	[kata('gaji(?:an)?|upah|honor|thr|lembur|bonus\\s+karyawan|uang\\s+makan\\s+karyawan|tukang|kuli|kernet'), [/\bgaji\b/i, /upah|tenaga\s+kerja|uang\s+jalan/i]],
	[kata('(?:admin|administrasi|biaya|potongan)\\s+(?:bank|transfer|edc|qris)|bunga\\s+(?:bank|pinjaman)'), [/administrasi\s+bank|\bbank\b/i, /administrasi/i]],
	[kata('(?:komisi|potongan|admin|fee)\\s+(?:gofood|grabfood|shopeefood|ojol|gojek|grab|shopee|tokopedia|marketplace)'), [/ojol|marketplace|merchant/i, /komisi/i]],
	[kata('listrik|pln|token(?:\\s+listrik)?|pdam|air(?!\\s+(?:galon|mineral|isi|minum|es|panas|jeruk|kelapa))'), [/listrik|\bair\b|utilitas|pdam/i]],
	[kata('gas|elpiji|lpg'), [/\bgas\b|elpiji/i, /utilitas|listrik/i]],
	[kata('internet|wi-?fi|indihome|pulsa|kuota|paket\\s+data|telepon|telpon'), [/internet|wi-?fi|telepon|komunikasi|utilitas/i]],
	[kata('servis|service|perbaikan|benerin|betulin|memperbaiki|perawatan|ganti\\s+(?:ban|oli|lampu|kran|aki)'), [/perawatan|perbaikan|pemeliharaan|servis/i]],
	[kata('sewa|kontrak(?:an)?|ngontrak'), [/sewa(?!.*(?:alat|vendor))/i, /sewa/i]],
	[kata('iklan|ads|promosi|marketing|endorse|spanduk|brosur|banner|pamflet|baliho|flyer'), [/iklan|promosi|pemasaran/i, /acquisition|marketing/i], /bagi\s+hasil/i],
	[kata('bensin|bbm|pertalite|pertamax|solar|ongkir|ongkos(?:\\s+(?:kirim|jalan|angkut))?|parkir|tol|ojek|gosend|grabsend|kurir|ekspedisi|transport(?:asi)?|jne|jnt'), [/transport|pengiriman|kirim|ekspedisi|distribusi|bbm|ongkir|perjalanan/i]],
	[kata('cup|sedotan|plastik|kresek|kemasan|packaging|sterofoam|styrofoam|kertas\\s+(?:nasi|minyak)|mika|bungkusan|dus|kardus|paper\\s*bag|stiker|label|sendok\\s+plastik|tisu|tissue|tutup\\s+cup'), [/kemasan|packaging|plastik|pembungkus/i, /bahan|persediaan|pembelian/i]],
	[kata(BAHAN), [/bahan|persediaan|pembelian/i, /^(?:hpp|harga\s+pokok)/i, /pemakaian|material/i], /kemasan|plastik|packaging|upah|tenaga/i]
];
/** Barang modal: aset atau biaya? Itu keputusan, bukan kata kunci → tidak pernah dianggap pasti */
const BARANG_MODAL = kata('kompor|kulkas|freezer|showcase|blender|mixer|oven|meja|kursi|etalase|rak|gerobak|timbangan|mesin|laptop|komputer|printer|motor|mobil|kipas|ac|dispenser|chiller|tenda|panci|wajan|lampu|cctv|hp|tablet');
const KATA_UMUM = new Set('beban biaya usaha operasional lainnya lain akun harga pokok penjualan barang jasa untuk dari yang dengan beli bayar belanja uang toko warung kepada pada karyawan bulan bulanan harian minggu tahun hari kasir kantor utama langsung pemakaian cost modal terjual'.split(' '));
const MINUMAN = kata('gula|teh|kopi|susu|sirup|es\\s+batu|es\\s+kristal|galon|jeruk|lemon|leci|cincau|boba|air\\s+(?:galon|mineral|isi\\s+ulang)');

const KELUAR = ['BEBAN_OPERASIONAL', 'HPP', 'BEBAN_LAINNYA'];
const kataPenting = (/** @type {string} */ s) => s.toLowerCase().split(/[^a-z]+/).filter((k) => k.length >= 4 && !KATA_UMUM.has(k));

/**
 * @param {Akun[]} coa
 * @param {string} teks
 * @returns {{ id: number | null, pasti: boolean, kenal: boolean }}  pasti = false: hanya cadangan. kenal = jenis biayanya
 *   diketahui tetapi akunnya memang tidak ada di bagan akun (model pun tidak bisa memilih yang benar)
 */
export function akunPengeluaran(coa, teks) {
	const t = String(teks || '').toLowerCase();
	const calon = KELUAR.flatMap((tipe) => coa.filter((a) => a.tipeAkun === tipe));
	const modal = BARANG_MODAL.test(t);
	let kenal = false;
	for (const [pola, akun, hindari] of KELOMPOK) {
		if (!pola.test(t)) continue;
		// "servis kompor", "sewa mesin" jelas biayanya; "beli mesin kopi" belum tentu bahan
		if (modal && pola === KELOMPOK[KELOMPOK.length - 1][0]) break;
		for (const nama of akun) {
			const cocok = calon.filter((a) => nama.test(a.namaAkun) && !hindari?.test(a.namaAkun));
			if (cocok.length) return { id: ((MINUMAN.test(t) && cocok.find((a) => /minuman/i.test(a.namaAkun))) || cocok[0]).id, pasti: true, kenal: true };
		}
		kenal = true;
		break;
	}
	// Kata di kalimat ada di nama akun buatan pengguna ("beli voucher game" → "Biaya Voucher Game")
	const khusus = /gaji|upah|honor|bagi\s+hasil|komisi|sewa|penyusutan|bunga|susut|limbah/i;
	const milik = new Set(kataPenting(t));
	if (milik.size && !modal) {
		const skor = calon.filter((a) => !khusus.test(a.namaAkun)).map((a) => ({ a, n: kataPenting(a.namaAkun).filter((k) => milik.has(k)).length })).filter((x) => x.n).sort((x, y) => y.n - x.n);
		if (skor.length && (skor.length === 1 || skor[0].n > skor[1].n)) return { id: skor[0].a.id, pasti: true, kenal: true };
	}
	// Cadangan: akun "lain-lain", jangan sampai jatuh ke akun gaji hanya karena urutannya pertama
	const beban = calon.filter((a) => a.tipeAkun !== 'HPP');
	const cadangan = beban.find((a) => /\blain/i.test(a.namaAkun)) || beban.find((a) => /umum|operasional/i.test(a.namaAkun)) || beban.find((a) => !khusus.test(a.namaAkun)) || calon.find((a) => a.tipeAkun === 'HPP' && !khusus.test(a.namaAkun)) || calon[0];
	return { id: cadangan?.id ?? null, pasti: false, kenal };
}

/** Kata barang tanpa angka, satuan, dan kata kerja — kunci ingatan "barang ini masuk akun apa". @param {string} teks */
export function kunciBarang(teks) {
	return String(teks || '')
		.toLowerCase()
		.replace(/(?:rp\.?\s*)?\d[\d.,]*\s*(?:rb|ribu|k|jt|juta|kg|kilo|gr|gram|liter|ltr|ml|pcs|dus|pak|pack|bungkus|botol|buah|biji|lusin|ikat|tabung|karung|bal|x)?\b/g, ' ')
		.replace(/\b(?:catat|catatkan|tolong|input|uang|keluar|masuk|beli|membeli|bayar|belanja|pengeluaran|biaya|pakai|via|lewat|qris|transfer|tunai|cash|gopay|ovo|dana|total|harga|seharga|per|kemarin|tadi|hari|ini|pagi|siang|sore|malam|buat|untuk|di|ke|dari|yang|dan|sama|ya|kak)\b/g, ' ')
		.replace(/[^a-z\s]/g, ' ')
		.split(/\s+/)
		.filter((k) => k.length > 1)
		.sort()
		.join(' ')
		.slice(0, 80);
}

/**
 * Keterangan rapi untuk kartu: tanpa nominal dan cara bayar, supaya "beli gula 20rb" dan "beli gula 25rb"
 * terkumpul sebagai barang yang sama di laporan.
 * @param {string} teks
 */
export function rapikanCatatan(teks) {
	const asli = String(teks || '').trim();
	const rapi = asli
		.replace(/^(?:tolong\s+)?(?:catat(?:kan)?|input|masukkan)\s+/i, '')
		.replace(/^(?:uang|pemasukan|pengeluaran)\s+(?:masuk|keluar)?\s*:\s*/i, '')
		.replace(/\b(?:di)?(?:bayar|pakai|via|lewat)\s+(?:pakai\s+|via\s+|lewat\s+)?(?:qris|transfer|tf|tunai|cash|gopay|ovo|dana|shopeepay|debit|bca|bri|bni|mandiri)\b/gi, ' ')
		.replace(/\b(?:qris|tunai|cash|transfer|tf|gopay|ovo|shopeepay|bca|bri|bni|mandiri)\s*$/i, ' ')
		.replace(/(?:\b(?:total(?:nya)?|seharga|harga(?:nya)?|sebesar|senilai|habis|jadi)\s+)?(?:@\s*)?(?:\brp\.?\s*\d[\d.,]*(?:\s*(?:rb|ribu|k|jt|juta)\b)?|\b\d[\d.,]*\s*(?:rb|ribu|k|jt|juta)\b|\b\d{1,3}(?:\.\d{3})+\b|\b\d{4,}\b)/gi, ' ')
		.replace(/\s+([,.;])/g, '$1')
		.replace(/[\s,.;:@x-]+$/i, (s) => (/x/i.test(s) && !/\sx/i.test(s) ? s.trimEnd() : ''))
		.replace(/\s+/g, ' ')
		.trim();
	const hasil = rapi.replace(/[^a-z]/gi, '').length >= 3 ? rapi : asli;
	return hasil.charAt(0).toUpperCase() + hasil.slice(1);
}
