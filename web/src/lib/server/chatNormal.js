/**
 * Pembersih ketikan untuk chat AI — tanpa model, 0 token.
 *
 * Pemilik UMKM mengetik cepat di HP: singkatan ("brp", "kmrn", "pndptn"), salah ketik ("pendaptaan",
 * "pengluaran", "novmber"), huruf berulang ("omzeeet"), kata dempet ("tanggal11", "11nov"), dan angka dalam
 * kata ("empat ratus ribu"). Modul ini merapikannya supaya aturan (periode, perintah catat, topik, jawaban
 * instan) tetap paham. Bila maksud tetap tidak tertebak, `tebakMaksud` memberi pilihan untuk ditanyakan balik.
 */

/** Singkatan & bahasa chat → kata baku (dicocokkan per kata utuh). */
const SINGKATAN = {
	brp: 'berapa', brpa: 'berapa', brapa: 'berapa', berap: 'berapa', berepa: 'berapa', brape: 'berapa',
	kmrn: 'kemarin', kmarin: 'kemarin', kemaren: 'kemarin', kmaren: 'kemarin', kemrin: 'kemarin',
	hr: 'hari', hri: 'hari', bln: 'bulan', bulam: 'bulan', mgg: 'minggu', mingu: 'minggu', thn: 'tahun', th: 'tahun',
	tgl: 'tanggal', tggl: 'tanggal', tangal: 'tanggal', tnggl: 'tanggal',
	pndptn: 'pendapatan', pdptn: 'pendapatan', pendptn: 'pendapatan', pendpt: 'pendapatan', pndapatan: 'pendapatan',
	pmsukan: 'pemasukan', pmskn: 'pemasukan', pemasukkan: 'pemasukan',
	pngluaran: 'pengeluaran', pngeluaran: 'pengeluaran', pengluaran: 'pengeluaran', pengeluran: 'pengeluaran', pngl: 'pengeluaran',
	pnjualan: 'penjualan', penjulan: 'penjualan', pnjln: 'penjualan', jualan: 'penjualan',
	omset: 'omzet', omsed: 'omzet', omzed: 'omzet', omst: 'omzet', omzt: 'omzet',
	stock: 'stok', stck: 'stok', setok: 'stok', stk: 'stok',
	trx: 'transaksi', trans: 'transaksi', transaks: 'transaksi', tranksaksi: 'transaksi',
	ctt: 'catat', cttn: 'catatan', ctat: 'catat', ctet: 'catat',
	byr: 'bayar', bayr: 'bayar', blnj: 'belanja', blanja: 'belanja', blnja: 'belanja', bli: 'beli',
	brg: 'barang', hrg: 'harga', jml: 'jumlah', ttl: 'total', tot: 'total', lpran: 'laporan',
	untg: 'untung', utg: 'hutang', ptg: 'piutang', krywn: 'karyawan', plggn: 'pelanggan', supp: 'supplier', suplier: 'supplier',
	gmn: 'gimana', gmna: 'gimana', gimn: 'gimana', knp: 'kenapa', knpa: 'kenapa', npa: 'kenapa',
	gak: 'tidak', ga: 'tidak', gk: 'tidak', nggak: 'tidak', ngga: 'tidak', enggak: 'tidak', tdk: 'tidak',
	udh: 'sudah', udah: 'sudah', sdh: 'sudah', blm: 'belum', blom: 'belum',
	yg: 'yang', dgn: 'dengan', utk: 'untuk', dr: 'dari', sm: 'sama', aj: 'aja', jg: 'juga', lg: 'lagi',
	tlg: 'tolong', tolongin: 'tolong', liat: 'lihat', lht: 'lihat', cekin: 'cek', tampilin: 'tampilkan',
	skrg: 'sekarang', skrng: 'sekarang', skg: 'sekarang', hrini: 'hari ini', hariini: 'hari ini',
	peb: 'feb', pebruari: 'februari', nopember: 'november', nop: 'nov', agt: 'agu', agst: 'agu'
};

/** Bahasa sehari-hari → kata baku. Bukan salah ketik, jadi tidak ditampilkan sebagai "saya baca sebagai …". */
const GAUL = {
	seceng: '1rb', noceng: '2rb', goceng: '5rb', ceban: '10rb', noban: '20rb', goban: '50rb', catet: 'catat',
	masukin: 'masukkan', balikin: 'kembalikan', kembaliin: 'kembalikan', beliin: 'beli', bayarin: 'bayar', kejual: 'terjual', kejualan: 'terjual', dapet: 'dapat', duit: 'uang', abis: 'habis', rame: 'ramai', gede: 'besar',
	naikin: 'naikkan', turunin: 'turunkan', lunasin: 'lunasi', ngutang: 'berutang', ngebon: 'berutang',
	sampe: 'sampai', kalo: 'kalau', klo: 'kalau', trus: 'terus', belom: 'belum', pengin: 'pengen', kepake: 'terpakai',
	orderan: 'pesanan', "jum'at": 'jumat', ampe: 'sampai', buatin: 'buatkan', bandingin: 'bandingkan', gimana2: 'gimana'
};
/** Akhiran "-nya" pada kata kunci ("omzetnya", "stoknya") dibuang supaya polanya tetap cocok. */
const BERAKHIRAN_NYA = /^(omzet|omset|untung|laba|rugi|cuan|profit|pengeluaran|pemasukan|pendapatan|penjualan|penghasilan|stok|sisa|harga|h?utang|piutang|kasbon|saldo|modal|biaya|gaji|total|jumlah)nya$/;

/** Kata kunci domain yang boleh menjadi hasil koreksi salah ketik (≥5 huruf supaya aman). */
const KOSAKATA = [
	'pendapatan', 'pemasukan', 'pengeluaran', 'penjualan', 'penghasilan', 'keuntungan', 'kerugian', 'omzet', 'saldo',
	'kemarin', 'tanggal', 'berapa', 'minggu', 'sekarang', 'laporan', 'riwayat', 'transaksi', 'catatan', 'catatkan',
	'produk', 'persediaan', 'restock', 'terlaris', 'menipis', 'kesehatan', 'analisis', 'bandingkan', 'perbandingan',
	'belanja', 'pembelian', 'karyawan', 'pelanggan', 'supplier', 'piutang', 'hutang', 'tagihan', 'keuangan',
	'tampilkan', 'tunjukkan', 'kenapa', 'bagaimana', 'januari', 'februari', 'agustus', 'september', 'oktober',
	'november', 'desember', 'terjual', 'listrik', 'pembayaran', 'pengingat', 'grafik', 'rata-rata'
];

/** Kata umum yang TIDAK boleh "dikoreksi" walau mirip kata kunci. */
const KATA_UMUM = new Set(
	`ini itu yang dan atau untuk dari ke di sama saya aku kamu kak bang mau minta tolong lihat cek catat jual beli bayar
	sudah belum kenapa gimana apa siapa kapan mana total semua hanya juga lagi dong deh ya nih tuh kok sih banget sekali
	lebih kurang naik turun besar kecil sedang baru lama pagi siang sore malam kopi teh gula susu es nasi ayam mie roti air
	cup gelas porsi botol bungkus pcs buah kg gram liter harga jumlah uang kas bank tunai transfer qris hari bulan tahun
	bukan bisa buat ada tidak sudah masuk keluar laku laris habis stok rugi laba untung modal sewa gaji listrik bensin
	pembeli pemasok pesanan pesan menu toko usaha unit cabang bebas makan minum jalan barang tempat kerja kemarin besok
	ramai sepi sibuk harga utang berutang kasbon orang warung senin selasa rabu kamis jumat sabtu terakhir segera perlu harus
	lunas favorit dibeli terpakai uang belanja masih tinggal tersisa buka tutup jadi baru ubah ganti naikkan turunkan
	lusa tadi nanti minggu kemudian selama sampai hingga mulai tanggal berapa`.split(/\s+/)
);

const ANGKA_KATA = { nol: 0, satu: 1, se: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11 };
const PENGALI = { puluh: 10, belas: 10, ratus: 100, ribu: 1_000, rb: 1_000, juta: 1_000_000, jt: 1_000_000, miliar: 1_000_000_000 };

/**
 * Jarak Damerau-Levenshtein (penyisipan, penghapusan, penggantian, pertukaran huruf bersebelahan).
 * @param {string} a
 * @param {string} b
 */
export function jarakEdit(a, b) {
	const m = a.length;
	const n = b.length;
	if (Math.abs(m - n) > 2) return 3;
	/** @type {number[][]} */
	const d = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
	for (let i = 1; i <= m; i++) {
		for (let j = 1; j <= n; j++) {
			const biaya = a[i - 1] === b[j - 1] ? 0 : 1;
			d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + biaya);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
		}
	}
	return d[m][n];
}

/** Kata tanya dan waktu yang hanya dikoreksi bila hurufnya tertukar atau dobel ("bualn", "gimanna", "terkahir"). */
const KATA_TANYA = 'bulan tahun minggu sekarang sampai terakhir kemarin untung rekap ringkasan rangkuman laporan gimana bagaimana jualan keluar masuk dapat berapa terjual laris banyak paling tanggal pekan'.split(' ');

/**
 * Beda hanya karena dua huruf bersebelahan tertukar atau ada huruf dobel.
 * @param {string} a @param {string} b
 */
export function miripKetik(a, b) {
	if (a === b) return true;
	const rapat = (/** @type {string} */ x) => x.replace(/([a-z])\1+/g, '$1');
	if (rapat(a) === rapat(b)) return true;
	if (a.length !== b.length) return false;
	const i = [...a].findIndex((c, k) => c !== b[k]);
	return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

/**
 * Kata kunci terdekat untuk satu kata yang salah ketik, atau null.
 * @param {string} kata
 */
export function koreksiKata(kata) {
	if (kata.length < 5 || KATA_UMUM.has(kata) || KOSAKATA.includes(kata) || /\d/.test(kata)) return null;
	if (KATA_TANYA.includes(kata)) return null;
	const tukar = KATA_TANYA.find((v) => miripKetik(kata, v)) || KOSAKATA.find((v) => v.length >= 5 && miripKetik(kata, v));
	if (tukar) return tukar;
	let terbaik = null;
	let jarakTerbaik = 9;
	for (const v of KOSAKATA) {
		if (v[0] !== kata[0]) continue;
		const batas = v.length >= 8 ? 2 : 1;
		const j = jarakEdit(kata, v);
		if (j <= batas && j < jarakTerbaik) {
			terbaik = v;
			jarakTerbaik = j;
		}
	}
	return terbaik;
}

/**
 * "empat ratus ribu" → "400000", "dua juta lima ratus ribu" → "2500000", "setengah juta" → "500000".
 * @param {string} teks
 */
export function angkaDariKata(teks) {
	const KATA = /^(nol|satu|se|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|puluh|belas|ratus|ribu|juta|miliar|seratus|seribu|sejuta|setengah)$/;
	const token = teks.split(/(\s+)/);
	/** @type {string[]} */
	const keluar = [];
	let i = 0;
	while (i < token.length) {
		if (!KATA.test(token[i]?.toLowerCase() || '')) {
			keluar.push(token[i]);
			i++;
			continue;
		}
		// "86 ribu dua hari lalu": "ribu" milik 86, "dua" milik harinya
		if (/^(ribu|juta|miliar)$/i.test(token[i]) && /\d$/.test(keluar.join('').trimEnd())) {
			keluar.push(token[i]);
			i++;
			continue;
		}
		// kumpulkan deret kata bilangan (diselingi spasi)
		/** @type {string[]} */
		const deret = [];
		let j = i;
		while (j < token.length && (KATA.test(token[j]?.toLowerCase() || '') || (/^\s+$/.test(token[j]) && KATA.test(token[j + 1]?.toLowerCase() || '')))) {
			if (!/^\s+$/.test(token[j])) deret.push(token[j].toLowerCase());
			j++;
		}
		// "lima puluh ribu dua hari lalu": bilangan kedua milik keterangan waktu/jumlah, bukan 50.002
		const berikut = (token[j + 1] || '').toLowerCase();
		const ribu = Math.max(deret.lastIndexOf('ribu'), deret.lastIndexOf('juta'), deret.lastIndexOf('miliar'));
		if (ribu >= 0 && ribu < deret.length - 1 && /^(hari|minggu|pekan|bulan|tahun|jam|kali|kilo|kg|liter|porsi|cup|gelas|pcs|biji|buah|bungkus|botol|dus|tabung|orang)\b/.test(berikut)) {
			const depan = hitungDeret(deret.slice(0, ribu + 1));
			const belakang = hitungDeret(deret.slice(ribu + 1));
			if (depan != null && belakang != null) {
				keluar.push(`${depan} ${belakang}`);
				i = j;
				continue;
			}
		}
		// "dua empat ribu": 24 ribu atau 2 buah × 4 ribu? Dibiarkan supaya ditanyakan, bukan ditebak
		const SATUAN = /^(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)$/;
		const rancu = deret.some((k, a) => SATUAN.test(k) && SATUAN.test(deret[a + 1] || ''));
		const nilai = rancu ? null : hitungDeret(deret);
		if (nilai == null || (deret.length === 1 && /^(se|setengah)$/.test(deret[0]))) {
			keluar.push(...token.slice(i, j));
		} else {
			keluar.push(String(nilai));
		}
		i = j;
	}
	return keluar.join('');
}

/**
 * Nilai deret kata bilangan: angka satuan → `kecil`, puluh/belas/ratus menggabung ke `grup`,
 * ribu/juta/miliar mengalikan grup ke `total`.
 * @param {string[]} deret
 */
function hitungDeret(deret) {
	let total = 0;
	let grup = 0;
	let kecil = 0;
	let akhir = 0;
	let ada = false;
	const kata = deret.flatMap((w) => (w === 'seratus' ? ['se', 'ratus'] : w === 'seribu' ? ['se', 'ribu'] : w === 'sejuta' ? ['se', 'juta'] : [w]));
	for (const x of kata) {
		if (x === 'setengah') {
			// "satu setengah juta" = 1,5 juta; "satu juta setengah" = 1,5 juta
			if (akhir && !grup && !kecil) total += akhir / 2;
			else kecil += 0.5;
			ada = true;
		} else if (x in ANGKA_KATA) {
			kecil = ANGKA_KATA[/** @type {keyof typeof ANGKA_KATA} */ (x)];
			ada = true;
		} else if (x === 'belas') {
			grup += kecil + 10;
			kecil = 0;
		} else if (x === 'puluh') {
			grup += (kecil || 1) * 10;
			kecil = 0;
		} else if (x === 'ratus') {
			grup += (kecil || 1) * 100;
			kecil = 0;
		} else if (x === 'ribu' || x === 'juta' || x === 'miliar') {
			total += (grup + kecil || 1) * PENGALI[x];
			akhir = PENGALI[x];
			grup = 0;
			kecil = 0;
		} else return null;
	}
	// "sejuta dua ratus" = 1.200.000; "sejuta dua" rancu → biarkan ditanyakan
	const sisa = grup + kecil;
	if (akhir === 1e6 && sisa > 0) return sisa >= 100 && sisa % 50 === 0 ? total + sisa * 1000 : null;
	return ada ? Math.round(total + sisa) : null;
}

const BULAN_POLA = '(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|sep|okt|nov|des)';

/** Sapaan di depan kalimat. "kak"/"bang"/"mas" hanya dibuang bila bukan awal nama ("kak maya bayar …"). */
const SAPAAN_DEPAN = /^(?:(?:halo|hallo|hai|hei|hi|min|mimin|admin|gan|eh|oh\s+iya|oh\s+ya|btw|permisi|mohon\s+maaf|maaf|assalamualaikum|asalamualaikum|kak|bang|bro|mas|mbak|sis|bos)\b(?:\s*[,.!]+\s*|\s+(?=(?:kak|bang|min|admin|bro|mas|mbak)\s*,|(?:saya|aku|mau|rp|\d[\d.,]*(?:rb|ribu|k|jt|juta)?|tolong|catat|input|beli|belanja|bayar|bayarin|jual|laku|terjual|kejual|dapat|dapet|habis|abis|omzet|omset|pengeluaran|pemasukan|pendapatan|penjualan|uang|duit|berapa|brp|stok|harga|cek|untung|laba|udah|sudah|tadi|kemarin|besok|hari|tanggal|tgl|tambah|hapus|ubah|yang|produk|apa|siapa|kapan|gimana|kenapa)\b)|(?<=halo|hallo|hai|hei|hi|min|mimin|admin|gan|eh|iya|ya|btw|permisi|maaf|assalamualaikum|asalamualaikum)\s+))+/;

/**
 * Bentuk tulisan yang sama artinya disatukan dulu: pesan beberapa baris, "75rebu", "tgl. 5", "1 juta 500 ribu", emoji.
 * @param {string} teks  huruf kecil
 */
/** Kata Jawa/Sunda/Cirebon yang lazim terselip di chat pemilik usaha @type {[RegExp, string][]} */
const DAERAH = [
	[/\b(?:dina\s+iki|dino\s+iki|dinten\s+ayeuna|dina\s+ieu|poe\s+ieu|dinten\s+ieu)\b/g, 'hari ini'],
	[/\b(?:wingi|kamari)\b/g, 'kemarin'],
	[/\b(?:piro|sabaraha|pira)\b/g, 'berapa'],
	[/\b(?:tuku|meuli|mundut)\b/g, 'beli'],
	[/\b(?:adol|ngajual|ngical)\b/g, 'jual'],
	[/\bpayu\b/g, 'laku'],
	[/\b(?:entuk|oleh|kenging|meunang)\s+(?=(?:duit|uang|artos)\b)/g, 'dapat '],
	[/\b(?:duite|duit|artos)\b/g, 'uang'],
	[/\bmlebu\b/g, 'masuk'],
	[/\bmetu\b/g, 'keluar'],
	[/\bmayar\b/g, 'bayar'],
	[/\b(?:soko|seko|tina|saking)\s+(?:dodolan|jualan|icalan)\b/g, 'dari jualan'],
	[/\bgulo\b/g, 'gula'],
	[/(\d)\s*ewu\b/g, '$1rb'],
	[/\bsatus\s+ewu\b/g, '100rb'], [/\brong\s*atus\s+ewu\b/g, '200rb'], [/\bseket\s+ewu\b/g, '50rb'], [/\bselawe\s+ewu\b/g, '25rb'],
	[/\brong\s*puluh\s+ewu\b/g, '20rb'], [/\btelung\s*puluh\s+ewu\b/g, '30rb'], [/\bpatang\s*puluh\s+ewu\b/g, '40rb'], [/\bsepuluh\s+ewu\b/g, '10rb'], [/\blimang\s+ewu\b/g, '5rb'], [/\brong\s+ewu\b/g, '2rb']
];
const UANG_K = '(?:rp\\.?\\s*)?\\d[\\d.,]*\\s*(?:rb|ribu|k|jt|juta)|(?:rp\\.?\\s*)?\\d{1,3}(?:\\.\\d{3})+|(?:rp\\.?\\s*)?\\d{4,}';
const UKURAN = 'kg|kilo|liter|dus|pak|pack|karung|sak|galon|tabung|ikat|kotak|bal|papan|butir|ekor|meter|lembar|roll?|kaleng|sachet|renceng';

const SALAM = /^(?:(?:pagi|siang|sore|malam)\s+(?:kak|kakak|min|bang|mas|mbak|semua)|halo+|hallo+|hai+|hei+|hey|hi|permisi|punten|misi|btw|oh\s+(?:iya|ya)|mohon\s+maaf|assalam\s*u?\s*'?alaikum|asalamu?alaikum|selamat\s+(?:pagi|siang|sore|malam)|min|mimin|admin|gan|bos|boss|bro|sis)\b[\s,.!]*(?=\S)/;
const PANGGILAN = /^(?:kakak|kak|kk|bang|abang|mas|mbak|mba)\b[\s,.!]*(?=\S)/;
// "kak rina bayar 30rb": orang yang melakukan sesuatu, bukan sapaan
const ORANG_BERBUAT = /^(?:kakak|kak|kk|bang|abang|mas|mbak|mba)\s+(?!(?:beli|belanja|bayar|bayarin|jual|laku|catat|catet|tolong|tadi|td|barusan|kemarin|kmrn|kemaren|hari|pagi|siang|sore|malam|saya|aku|sy|gue|gw|mau|minta|bisa|boleh|udah|udh|sudah|belum|blm|baru|habis|abis|lupa|ini|itu|ada|kalau|kalo|berapa|brp|siapa|apa|kapan|pengeluaran|pemasukan|omzet|omset|uang|duit|untuk|buat|rp|transfer|tf|utang|hutang|dapat|dapet|terima|keluar|masuk|total|untung|stok|harga|cek|lihat|kakak|kak|bang|mas|mbak|min|pak|bapak|bu|ibu|bpk|yang|yg|supplier|pemasok|agen|toko|pelanggan|pembeli|customer|orang|kurang|lebih|katering|kembalikan|balikin|refund|retur|acara|gojek|grab|gofood|grabfood|shopee|shopeefood|tokopedia|promo|penjualan|pendapatan|terakhir|produk|barang|menu|jangan|gak|ga|nggak|enggak|tidak|batal|besok|nanti|ingatkan|setor|tarik|kirim|titip|modal|pinjam|pinjem|gaji|upah|sewa|biaya|ongkir|ongkos|parkir|bensin|listrik|gas|air|dp|pelunasan|cicilan|nyicil|cicil|bon|kasbon|nagih|tagih|tolongin|input|masukin|masukkan|kapan|gimana|bagaimana|kenapa|tanya|nanya|dari|ke|di|sama|terus|lalu|cuma|hanya|semua|es|teh|kopi|nasi|ayam|bubur|sate|kerupuk)\b)[a-z][a-z.']*(?:\s+[a-z][a-z.']*){0,3}?\s+(?:bayar|beli|borong|pesan|pesen|order|transfer|tf|trf|ambil|lunas|lunasi|lunasin|melunasi|nyicil|cicil|setor|dp|minta|pinjam|pinjem|minjem|minjam|ngutang|berutang|utang|hutang|kasbon|ngebon|bon|balikin|kembalikan|nagih|titip|nitip|jajan|udah|sudah|belum|retur|kasih|ngasih)\b/;
const EKOR = /[\s,]*(?:\b(?:ya+|yaa+|dong|donk|nih|deh|sih|kak|kk|kakak|min|mimin|admin|gan|bos|bro|sis|bang|makasih|makasi|mksh|trims|terima\s*kasih|thanks|thx|tq|hehe+|hihi+|haha+|wkwk\w*)|[.!~…]+)$/;

/**
 * Buang salam di depan dan basa-basi di belakang, supaya "halo kak … ya makasih!" dibaca sama dengan intinya saja.
 * @param {string} teks
 */
export function buangBasaBasi(teks) {
	let t = teks.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, ' ').replace(/[ \t]+/g, ' ').trim();
	const kata = (/** @type {string} */ x) => x.split(/\s+/).filter(Boolean).length;
	for (let i = 0; i < 6; i++) {
		const baru = SALAM.test(t) ? t.replace(SALAM, '') : PANGGILAN.test(t) && !ORANG_BERBUAT.test(t) ? t.replace(PANGGILAN, '') : t;
		if (baru === t || kata(baru) < 2) break;
		t = baru;
	}
	if (!/\?\s*$/.test(t)) {
		for (let i = 0; i < 6; i++) {
			const baru = t.replace(EKOR, '').trimEnd();
			if (baru === t || kata(baru) < (/[.!~…]$/.test(t) ? 1 : 2)) break;
			t = baru;
		}
	}
	return t;
}

const NAMA_BULAN = 'januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|agt|sep|sept|okt|nov|des';

const AKHIR_BULAN = { jan: 31, feb: 28, mar: 31, apr: 30, mei: 31, jun: 30, jul: 31, agu: 31, agt: 31, sep: 30, okt: 31, nov: 30, des: 31 };

/**
 * Pertanyaan yang sama dengan susunan lain: "hari ini keluar berapa" = "pengeluaran hari ini berapa".
 * Hanya untuk kalimat tanpa nominal, supaya kalimat transaksi tidak ikut berubah.
 * @param {string} t
 */
function satukanTanya(t) {
	if (new RegExp(UANG_K).test(t) && /\d\s*(rb|ribu|k|jt|juta)\b|\d{4,}(?<!\b20\d\d)|\d\.\d{3}/.test(t)) return t;
	return t
		.replace(/\b(hari|minggu|pekan|bulan|tahun)\s+sekarang\b/g, '$1 ini')
		.replace(new RegExp(`\\bbulan\\s+(?=(?:${NAMA_BULAN})\\b)`, 'g'), '')
		.replace(/^(.*?)[\s,]*\b(?:uang\s+)?keluar(?:nya)?\s+(?:uang\s+)?berapa(?:\s+(?:ya|sih|uang))?\s*(\?*)$/, (x, w, q) => (/\b(yang|produk|barang|stok|siapa|buat|untuk)\b/.test(w) || !/\b(ini|lalu|kemarin|terakhir|sampai|tanggal|tgl|hari|bulan|minggu|tahun|tadi)\b|\d/.test(w) && !new RegExp(`\\b(${NAMA_BULAN})\\b`).test(w) ? x : `pengeluaran ${w} berapa${q}`))
		.replace(/^(.*?)[\s,]*\b(?:uang\s+)?(?:dapat|dapet|masuk)(?:nya)?\s+(?:uang\s+)?berapa(?:\s+(?:ya|sih|uang))?\s*(\?*)$/, (x, w, q) => (/\b(yang|produk|barang|stok|siapa|dari(?!\s+(?:tanggal|tgl))|qris|transfer|tunai|untung|laba)\b/.test(w) || !/\b(ini|lalu|kemarin|terakhir|sampai|tanggal|tgl|hari|bulan|minggu|tahun|tadi)\b|\d/.test(w) && !new RegExp(`\\b(${NAMA_BULAN})\\b`).test(w) ? x : `pemasukan ${w} berapa${q}`))
		// "awal bulan sampai sekarang" = bulan ini
		.replace(/\b(?:dari\s+|sejak\s+)?awal\s+(bulan|tahun|minggu)\s+(?:ini\s+)?(?:sampai|hingga|sd|s\/d)\s+(?:sekarang|hari\s+ini)\b/g, '$1 ini')
		.replace(/^((?:berapa\s+)?(?:omzet|omset|pengeluaran|pemasukan|penjualan|untung|laba|transaksi)\s+)(\d{1,2})\s+hari\s+ini\b/, '$1$2 hari terakhir')
		.replace(new RegExp(`\\b(${NAMA_BULAN})\\s*(?:sampai|hingga|sd|s\\/d|-)\\s*(${NAMA_BULAN})\\b(?!\\s*\\d)`), (_x, a, b) => `tanggal 1 ${a} sampai ${AKHIR_BULAN[/** @type {keyof typeof AKHIR_BULAN} */ (b.slice(0, 3))] || 31} ${b}`)
		.replace(/^(?:berapa\s+)?(?:uang\s+kas|duit\s+kas|kas\s+(?:saya|toko)|(?:uang|duit)\s+(?:di|dalam)\s+laci|sisa\s+(?:uang|kas))(?:\s+(?:saya|sekarang|saat\s+ini|hari\s+ini))?(?:\s+berapa)?\s*(\?*)$/, 'saldo kas berapa$1')
		.replace(/^(.*?)\brugi\s+(?:tidak|gak|ga|nggak|enggak|apa\s+tidak)\b/, '$1untung ')
		.replace(/^(?!.*\b(?:omzet|omset|pengeluaran|biaya)\b)((?:.*\s)?)(listrik|air|gas|sewa|bensin|wifi|internet|pulsa|parkir|gaji|ongkir|sampah)((?:\s+(?:hari\s+ini|kemarin|(?:minggu|bulan|tahun)\s+(?:ini|lalu|kemarin)))?)\s+(?:habis\s+)?berapa(\s*\?*)$/, (x, a, k, w, q) => (/^(?:|(?:hari\s+ini|kemarin|(?:minggu|bulan|tahun)\s+(?:ini|lalu|kemarin)|bayar|total)\s*)*$/.test(a.trim()) && (a.trim() || w) ? `pengeluaran ${k} ${a.replace(/\b(bayar|total)\b/, '')}${w} berapa${q}` : x))
		.replace(/^((?:hari\s+ini|kemarin|tadi|(?:minggu|bulan)\s+(?:ini|lalu|kemarin))?)\s*(?:sudah\s+)?(?:laku|yang\s+masuk|(?:uang\s+)?(?:yang\s+)?masuk|dapat|dapet)\s+berapa\s*((?:hari\s+ini|kemarin|tadi|(?:minggu|bulan)\s+(?:ini|lalu|kemarin))?)(\s*\?*)$/, (x, a, b, q) => (a || b ? `omzet ${a || b} berapa${q}` : x))
		.replace(/^berapa\s+(?:uang\s+)?yang\s+(masuk|keluar)\s+(?=hari|kemarin|minggu|bulan|tahun|tanggal)/, (_x, a) => (a === 'masuk' ? 'berapa omzet ' : 'berapa pengeluaran '))
		.replace(/^((?:hari\s+ini|kemarin|tadi|(?:minggu|bulan)\s+(?:ini|lalu|kemarin)|tanggal\s+\d+)?)\s*(?:saya\s+|kita\s+|sudah\s+)?(beli|belanja|jual|laku)\s+apa(?:\s+(?:aja|saja))?\s*((?:hari\s+ini|kemarin|tadi|(?:minggu|bulan)\s+(?:ini|lalu|kemarin))?)(\s*\?*)$/, (x, a, k, b, q) => (a || b ? `daftar transaksi ${/beli|belanja/.test(k) ? 'keluar' : 'masuk'} ${a || b}${q}` : x))
		.replace(/^(?:berapa\s+)?(?:total\s+|pembayaran\s+|uang\s+|yang\s+)*(qris|transfer|tunai|cash)(?:\s+(?:yang\s+)?masuk)?(?=\s+(?:berapa|hari|kemarin|minggu|bulan|tahun|tanggal|\d))(?!.*\b(?:cara|bisa|kenapa|ke|buat|untuk)\b)/, 'omzet $1')
		.replace(/\bkeluar\s+berapa\s+(porsi|cup|gelas|pcs|bungkus|biji|buah|botol)\b/, 'laku berapa $1')
		.replace(/\b(?:uang(?:nya)?|duit(?:nya)?)\s+(?:(?:habis|abis|lari|pergi)(?:\s+(?:buat|untuk|ke))?\s+(?:apa|mana|kemana)|(?:habis|abis|lari|pergi)?\s*ke\s*mana)(?:\s+(?:aja|saja))?\b/, 'pengeluaran terbesar')
		.replace(/^(?:bandingkan|perbandingan)\s+(?:omzet\s+)?(?:qris|tunai|transfer|cash)\s+(?:dan|sama|vs|dengan)\s+(?:qris|tunai|transfer|cash)\b/, 'omzet per metode bayar')
		.replace(/\brerata\b/g, 'rata-rata')
		.replace(/\btersibuk\b/g, 'paling sibuk')
		.replace(/\bteramai\b/g, 'paling ramai')
		.replace(/\b(?:paling\s+boros|(?:uang\s+)?(?:paling\s+banyak\s+keluar|keluar\s+paling\s+banyak)|uang\s+paling\s+banyak\s+habis)\s+(?:buat|untuk|ke|di)\s+(?:apa|mana)\b/, 'pengeluaran terbesar')
		.replace(/^((?:.*\s)?)(?:uang\s+)?(?:habis|abis|kepakai|kepake)\s+berapa\s+(?:buat|untuk)\s+(?:beli\s+|bayar\s+)?(?=[a-z])/, '$1pengeluaran ')
		.replace(/\b(?:total|jumlah)?\s*transaksi\b(.*?)\s+berapa\s+kali\b/, 'berapa transaksi$1')
		.replace(/\bbanyak(?:nya)?\s+transaksi\b/, 'jumlah transaksi')
		.replace(/^yang\s+(?:di)?bayar\s+(?:pakai\s+|pake\s+|lewat\s+|via\s+)?(?=(?:qris|transfer|tunai|cash)\s+\S)/, 'penjualan ')
		.replace(/\bberapa\s+(?:orang\s+)?yang\s+(?:di)?bayar\s+(?:pakai\s+|pake\s+|lewat\s+|via\s+)?(?=(?:qris|transfer|tunai|cash)\b)/, 'penjualan ')
		.replace(/^(?!.*\b(?:penjualan|omzet|omset|pengeluaran|pemasukan|uang|saldo|biaya|admin|mdr)\b)(.*?)\s*\b(?:yang\s+)?(?:bayar\s+)?(?:pakai\s+|pake\s+|lewat\s+|via\s+)?(qris|transfer|tunai)\s+berapa(\s*\?*)$/, (x, w, m, q) => (/^(?:|.*\b(?:ini|lalu|kemarin|terakhir)|.*\d|.*\b(?:november|desember|oktober|september|agustus|juli|juni|mei|april|maret|februari|januari|nov|des|okt))\s*$/.test(w) ? `penjualan ${m} ${w} berapa${q}` : x))
		.replace(/\s{2,}/g, ' ');
}

/** @param {string} teks */
function satukanBentuk(teks) {
	let t = DAERAH.reduce((x, [dari, ke]) => x.replace(dari, ke), buangBasaBasi(teks))
		.replace(/\btoday\b/g, 'hari ini')
		.replace(/\b(?:tadi\s+malam|tadi\s+malem|semalam|semalem)\b/g, 'malam kemarin')
		.replace(/\byesterday\b/g, 'kemarin')
		.replace(/\b(hari|minggu|pekan|bulan|tahun)\s+(?:sekarang|saat\s+ini)\b/g, '$1 ini')
		.replace(/\b(omzet|omset|untung|laba|pengeluaran|pemasukan|penjualan|pendapatan|modal|stok)ku\b/g, '$1 saya')
		.replace(/\b(piro|pira|sabaraha)\b/g, 'berapa')
		// "duapuluh ribu", "dua puluhribu"
		.replace(/\b(dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)(puluh|belas|ratus|ribu|juta)/g, '$1 $2')
		.replace(/\b(puluh|belas|ratus|seratus|sepuluh|sebelas)(ribu|juta)\b/g, '$1 $2')
		.replace(/[ \t]*[\r\n]+[ \t]*/g, ', ')
		.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/(\d)\s*(?:rebu|rbu|ribuan|rebuan)\b/g, '$1rb')
		.replace(/(\d)\s*(?:jeti|jutaan)\b/g, '$1jt')
		// "Rp 24.000,00" → 24.000; "24,000" → 24.000 (tetapi "1,250 kg" tetap ukuran); "2 rts" → 200 ribu
		.replace(/(\d{1,3}(?:\.\d{3})+),(?:00|-)(?!\d)/g, '$1')
		.replace(/(?<![\d.,])(\d{1,3}(?:,\d{3})+)\b(?![.,]\d|\s*(?:kg|kilo|gr|gram|liter|l|ml|ton|meter|rb|ribu|k|jt|juta)\b)/g, (x) => x.replace(/,/g, '.'))
		.replace(/\b(\d)\s*(?:rts|ratus)\s*(?:rb|ribu)\b/g, (_x, a) => `${a}00rb`)
		.replace(/\brebu\b/g, 'ribu')
		.replace(/\b(?:tgl|tanggal)\.?\s*(?=\d)/g, 'tanggal ')
		.replace(/\bke?m[a-z]{2,5}n\s+lusa\b|\blusa\s+kemarin\b/g, '2 hari lalu')
		.replace(/,\s*-(?=\s|$)/g, '')
		// "tgl 20-25" = rentang; "20-12" tetap 20 Desember
		.replace(/\btanggal\s+(\d{1,2})\s*-\s*(\d{1,2})\b(?![-/]\d)/g, (x, a, b) => (Number(b) > 12 && Number(b) <= 31 && Number(a) < Number(b) ? `tanggal ${a} sampai ${b}` : x))
		.replace(/\b(per|tiap|menurut|berdasarkan)\s+cara\s+(?:bayar|pembayaran)\b/g, '$1 metode')
		// "beli gula 24rb lebih murah dari kemarin": pembanding harga, bukan tanggal transaksi
		.replace(/^((?:catat\s+)?(?:beli|belanja|kulakan)\b.*\d.*?)[\s,]+(?:lebih\s+|agak\s+)?(?:murah|mahal|naik|turun)\s+(?:dari|dibanding|daripada)(?:pada)?\s+(?:yang\s+)?(?:kemarin|(?:minggu|bulan)\s+(?:lalu|kemarin))(?=\s*(?:$|(?:di)?bayar|via|pakai|lewat|qris|transfer|tunai|cash))/, '$1')
		.replace(/\b(hari|minggu|pekan|bulan|tahun)\s+(?:yang|yg)\s+lalu\b/g, '$1 lalu')
		.replace(/\bkemarin\s+(?:dulu|dl)\b/g, '2 hari lalu')
		// "omzet 2025" = tahun, bukan Rp2.025
		.replace(/\b(omzet|omset|pengeluaran|pemasukan|pendapatan|penjualan|untung|keuntungan|laba|penghasilan)(nya)?\s+(20[12]\d)(?=\s*(?:$|[?!]|berapa|gimana|kak|ya|dong))/g, '$1$2 tahun $3')
		.replace(/\b(masing|rata|kira)2\b/g, '$1-$1')
		.replace(/\brata\s+rata\b/g, 'rata-rata')
		// "laku 10 sate harga 3500an" → "@3500"
		.replace(new RegExp(`\\bharga(?:nya)?\\s+(${UANG_K})\\s*-?an\\b`, 'g'), '@$1')
		// "2.489jt" = 2,489 juta, bukan 2.489 juta
		.replace(/(?<![\d.,])(\d{1,2})\.(\d{3})\s*(?:jt|juta)\b/g, '$1,$2jt')
		// "1/2 juta", "1 juta setengah", "1 setengah juta", "1jt200"
		.replace(/\b1\/2\s*(?:juta|jt)\b/g, '500rb')
		.replace(/\b1\/2\s+(?=(?:ribu|rb)\b)/g, '0,5 ')
		.replace(/\b(\d{1,3})\s*(?:juta|jt)\s+setengah\b/g, '$1,5jt')
		.replace(/\b(\d{1,3})\s+setengah\s+(?:juta|jt)\b/g, '$1,5jt')
		.replace(/\b(\d{1,3})(?:jt|\s*juta)(\d{3})\b(?!\s*(?:rb|ribu|k)\b|[.,]\d)/g, (_x, a, b) => `${Number(a) * 1000 + Number(b)}rb`)
		.replace(/\b(\d{1,3})\s*(?:jt|juta)\s+(\d00|\d50)(?=\s*(?:$|,))/g, (_x, a, b) => `${Number(a) * 1000 + Number(b)}rb`)
		// "jual es teh 3 kembalian 5rb": kembalian bukan nilai penjualannya
		.replace(new RegExp(`^((?:(?:catat|kemarin|tadi|barusan|hari\\s+ini|pagi|siang|sore|malam)\\s+)*(?:jual|laku|terjual)\\b(?!.*\\b(?:bayar|dibayar|uang|total)).*?)[\\s,]+kembali(?:an)?(?:nya)?\\s+(?:${UANG_K})(?![\\w.,]*\\d)`), '$1')
		// "12rb x 2" → "2 x 12rb"
		.replace(new RegExp(`(${UANG_K})\\s*(?:x|×|kali)\\s*(\\d{1,3})\\b(?!\\s*(?:rb|ribu|k|jt|juta)\\b|[.,]\\d)`, 'g'), '$2 x $1')
		// "parkir 2rb 3x" → "3 x 2rb"; "gaji 50rb per hari 6 hari" → "6 x 50rb"
		.replace(new RegExp(`(${UANG_K})\\s+(\\d{1,2})\\s*(?:x|kali)\\b(?!\\s*\\d(?!\\s*(?:hari|minggu|bulan|jam)\\b))`, 'g'), '$2 x $1')
		.replace(new RegExp(`(${UANG_K})\\s*(?:\\/|(?:se)?tiap\\s+|per\\s*|se)(hari|minggu|bulan|orang)\\s*(?:x\\s*|kali\\s+|untuk\\s+|selama\\s+|,\\s*)?(\\d{1,3})\\s*\\2\\b(?!\\s+(?:lalu|terakhir))`, 'g'), '$3 x $1')
		.replace(new RegExp(`\\b(\\d{1,3})\\s*(hari|minggu|bulan|orang)\\s*(?:x\\s*|@\\s*|,\\s*)?(${UANG_K})\\s*(?:\\/|per\\s*|se)\\2\\b`, 'g'), '$1 x $3')
		// "2 kg sekilonya 12rb", "2kg per kg 12rb", "2kg a 12rb" → "2 kg @12rb"
		.replace(new RegExp(`(\\b\\d+(?:[.,]\\d+)?\\s*(?:${UKURAN})\\b.*?)\\s(?:harga(?:nya)?\\s+)?(?:per\\s*(?:${UKURAN})|se(?:${UKURAN})|a)(?:nya)?\\s+(?:harga(?:nya)?\\s+)?(?=${UANG_K})`, 'g'), '$1 @')
		// "tadi ada yang beli es teh 2" = penjualan
		.replace(/^((?:(?:min|kak|tolong|dong|catat(?:kan|in)?|catet(?:in)?|tadi|barusan|kemarin|hari\s+ini|pagi|siang|sore|malam|itu|ya|jadi|gini)\s+)*)(?:ada\s+)?(?:(?:pembeli|pelanggan|customer|orang)(?:\s+yang)?|(?<=ada\s)yang)\s+(?:mem)?beli\b(?!.*(?:\?|\b(?:berapa|siapa|apa|kapan|gak|ga|nggak|tidak)\b))/, '$1jual')
		// Harga sesudah ditawar atau didiskon: "25rb nego 20rb", "harusnya 25rb dapat 20rb", "dari 25rb jadi 20rb"
		.replace(new RegExp(`(?:\\b(?:dari|harga(?:nya)?|harusnya|seharusnya|aslinya|tadinya|awalnya|normalnya)\\s+)*(?:${UANG_K})(?:an)?[\\s,]+(?:(?:tapi|tp|terus|trus|lalu|cuma|akhirnya|kena|dapat|dapet|di)\\s+)*(?:(?:di)?(?:tawar|nego|turun(?:in)?|korting|diskon)\\s*)+(?:(?:cuma|akhirnya|jadi(?:nya)?|dapat|dapet|ke|kena)\\s+)*(?=(?:${UANG_K}))(?!(?<=(?:diskon|korting|turun)\\s+)\\d)`, 'g'), '')
		.replace(new RegExp(`\\b(?:harusnya|seharusnya|aslinya|tadinya|awalnya|normalnya)\\s+(?:${UANG_K})[\\s,]+(?:(?:tapi|tp|terus|cuma|akhirnya)\\s+)*(?:dapat|dapet|jadi(?:nya)?|kena|(?:di)?bayar)\\s+(?:cuma\\s+)?(?=(?:${UANG_K}))`, 'g'), '')
		.replace(new RegExp(`\\b(?:dari|diskon|potongan|korting)\\s+(?:${UANG_K})[\\s,]+(?:jadi(?:nya)?|ke)\\s+(?=(?:${UANG_K}))`, 'g'), '')
		// "3 gelas harga satuan 6000" → "3 gelas @6000"
		.replace(new RegExp(`(\\b\\d{1,3}\\b.*?)[\\s,]+(?:dengan\\s+)?harga(?:nya)?\\s+(?:satuan(?:nya)?|per\\s*(?:gelas|cup|porsi|pcs|buah|biji|bungkus|botol)(?:nya)?|se(?:gelas|cup|porsi|buah|biji|bungkus|botol)(?:nya)?)\\s+(?=${UANG_K})`, 'g'), '$1 @')
		.replace(new RegExp(`(\\b\\d{1,3}\\b.*?)[\\s,]+(?:harga(?:nya)?\\s+)?masing[-\\s]*masing(?:nya)?\\s+(?:harga(?:nya)?\\s+)?(?=${UANG_K})`, 'g'), '$1 @')
		// "jual segelas es teh" = 1; "bawa 20 es teh laku 15 sisa 5" → yang terjual 15
		.replace(/\b(jual|laku|terjual|kejual)\b(.*?)\bse[-\s]?(gelas|cup|porsi|bungkus|botol|piring|mangkok|mangkuk|buah|biji|potong|ekor|kotak|cangkir)\b(?!\s*(?:nya|\d))/, '$1$21 $3')
		.replace(/^(?:tadi\s+)?(?:bawa|bikin|buat|masak|produksi|siapkan|siapin|dari)\s+(?:(\d{1,3})\s+([a-z][a-z\s]*?)|([a-z][a-z\s]*?)\s+(\d{1,3}))[\s,]+(?:yang\s+)?(?:laku|terjual|kejual)\s+(\d{1,3})(?:\s+(?:gelas|cup|porsi|bungkus))?(?:[\s,]+(?:sisa|sisanya)\s+\d{1,3})?\s*$/, (_x, _a, n1, n2, _b, laku) => `jual ${laku} ${n1 || n2}`)
		.replace(/^([a-z][a-z\s]*?)\s+(?:laku|terjual|kejual)\s+(\d{1,3})\s+dari\s+\d{1,3}\s*$/, 'jual $2 $1')
		.replace(/^((?:jual|laku|terjual|kejual)\s+.*\d{1,3}(?:\s+(?:gelas|cup|porsi|bungkus))?)[\s,]+sisa(?:nya)?\s+\d{1,3}\s*$/, '$1')
		// "rekap hari ini: masuk 700rb, keluar 250rb", "closing hari ini 1.250.000"
		.replace(new RegExp(`^(?:rekap(?:an)?|laporan|closing(?:an)?|tutup\\s+(?:toko|warung|kasir))\\b((?:\\s+(?:hari\\s+ini|kemarin|tadi|malam|sore))*)[\\s:,-]+(?=(?:masuk|keluar|pemasukan|pengeluaran|omzet|omset|penjualan|jualan|total)\\b.*(?:${UANG_K}))`), (_x, w) => (w ? `${w.trim()} ` : ''))
		.replace(new RegExp(`^(?:rekap(?:an)?|closing(?:an)?|tutup\\s+(?:toko|warung|kasir))\\b((?:\\s+(?:hari\\s+ini|kemarin|tadi|malam|sore))*)[\\s:,-]+(?=(?:${UANG_K})\\s*$)`), (_x, w) => `omzet${w} `)
		// "x3" / "3x" sebagai jumlah barang; "3 x 6000" tetap perkalian
		.replace(/\b(\d{1,3})\s*x\b(?!\s*(?:rp\.?\s*)?\d(?!\s*(?:hari|minggu|bulan)\s+(?:yang\s+)?(?:lalu|kemarin))|\s*(?:lipat|sehari|seminggu|sebulan))/g, '$1')
		.replace(/(?<!\d\s*)\bx\s*(\d{1,3})\b(?![.,]\d)(?!\s*(?:rb|ribu|k|jt|juta)\b)/g, '$1')
		.replace(/\b(\d{1,4}\s*(?:pcs|box|kotak|porsi|gelas|cup|bungkus|buah|biji|botol|kg|kilo|liter|dus|pak|pack))\s*x\s*(?=(?:rp\.?\s*)?\d)/g, '$1 @')
		// Daftar: "1) … 2) …", "* … * …", "… & …", "24rb/beli …"
		.replace(/^\s*1\s*[).]\s+(?=.*\s2\s*[).]\s)(.*)$/, (_x, isi) => isi.replace(/[\s,]+\d{1,2}\s*[).]\s+/g, ', '))
		.replace(/^[*•-]\s+/, '')
		.replace(/\s+[*•]\s+/g, ', ')
		.replace(/\s+&\s+/g, ' dan ')
		.replace(/\s*\/\s*(?=(?:beli|bayar|jual|laku|belanja)\b)/g, ', ')
		.replace(/\b(?:(?:dari|sejak|mulai)\s+)?awal\s+bulan\s+(sampai|sampe|hingga|s\/d|-)\s+(?:tanggal\s+)?(?=\d)/g, 'tanggal 1 $1 tanggal ')
		.replace(/\b(?:dari|sejak|mulai)\s+awal\s+bulan(?:\s+ini)?\b(?!\s+(?:lalu|kemarin))/g, 'bulan ini')
		.replace(/\b(?:dari|sejak|mulai)\s+awal\s+tahun(?:\s+ini)?\b(?!\s+(?:lalu|kemarin))/g, 'tahun ini');
	const tanpaSapaan = t.replace(SAPAAN_DEPAN, '');
	if (tanpaSapaan.split(' ').length >= 2) t = tanpaSapaan;
	// Ralat di tengah kalimat: "5, eh 6" → 6, "50rb bukan 40rb" → 50rb
	const N = '(?:rp\\.?\\s*)?\\d[\\d.,]*(?:\\s*(?:rb|ribu|k|jt|juta)\\b)?';
	// "bayar 20rb kembalian 5rb" → uang yang benar-benar masuk 15.000
	t = t.replace(/\b(?:di)?(?:bayar|uang)(?:nya)?\s+(?:rp\.?\s*)?(\d+(?:\.\d{3})*)\s*(rb|ribu|k)?[\s,]+(?:di)?kembali(?:an|in)?(?:nya)?\s+(?:rp\.?\s*)?(\d+(?:\.\d{3})*)\s*(rb|ribu|k)?(?![\w.])/g, (asli, a, b, c, d) => {
		const n = Number(a.replace(/\./g, '')) * (b ? 1000 : 1) - Number(c.replace(/\./g, '')) * (d ? 1000 : 1);
		return n > 0 ? `total ${n}` : asli;
	});
	return t
		.replace(new RegExp(`${N}\\s*,?\\s*(?:eh|ralat|maksudnya|maksud\\s+saya)[\\s,]+(?=${N})`, 'g'), '')
		.replace(new RegExp(`(${N})\\s*,?\\s*bukan\\s+${N}`, 'g'), '$1');
}

/** "1 juta 500 ribu" / "1jt 200rb" → satu nominal. @param {string} teks */
const gabungJutaRibu = (teks) =>
	teks.replace(/\b(\d{1,3})\s*(?:jt|juta)\s+(\d{1,3})\s*(?:rb|ribu|k)\b/g, (_m, a, b) => String(Number(a) * 1_000_000 + Number(b) * 1_000));

/** Isi satu lusin/kodi/pasang; hanya untuk penjualan, karena stok dihitung per buah. */
const ISI_KEMASAN = { lusin: 12, kodi: 20, pasang: 2 };

/**
 * "jual 3 lusin es teh" → "jual 36 es teh"; 2 lusin kerupuk harga 20rb per lusin → "24 kerupuk total 40000".
 * @param {string} teks
 */
function hitungLusin(teks) {
	if (!/\b(jual|terjual|laku|kejual|penjualan)\b/.test(teks)) return teks;
	const m = /\b(?:(\d{1,3}|setengah|satu)\s*|(se))(lusin|kodi|pasang)\b/.exec(teks);
	if (!m) return teks;
	const banyak = m[1] === 'setengah' ? 0.5 : m[2] || m[1] === 'satu' ? 1 : Number(m[1]);
	const isi = banyak * ISI_KEMASAN[/** @type {keyof typeof ISI_KEMASAN} */ (m[3])];
	const hasil = teks.replace(m[0], String(isi));
	return hasil.replace(new RegExp(`(?:@\\s*)(\\d[\\d.,]*)\\s*(rb|ribu|k|jt|juta)?|(\\d[\\d.,]*)\\s*(rb|ribu|k|jt|juta)?\\s*(?:\\/|per|se)\\s*${m[3]}`), (_x, a, b, c, d) => {
		const angka = a ?? c;
		const satuan = b ?? d;
		const n = satuan ? Number(angka.replace(',', '.')) * (/^(jt|juta)$/.test(satuan) ? 1_000_000 : 1_000) : Number(angka.replace(/[.,]/g, ''));
		return `total ${Math.round(n * banyak)}`;
	});
}

/**
 * Rapikan ketikan. `koreksi` mencatat kata yang diubah (untuk ditampilkan "saya baca sebagai …").
 * @param {string} teksAsli
 * @returns {{ teks: string, koreksi: { dari: string, ke: string }[] }}
 */
export function normalisasi(teksAsli) {
	/** @type {{ dari: string, ke: string }[]} */
	const koreksi = [];
	let t = satukanBentuk(String(teksAsli || '').toLowerCase());
	// huruf berulang ≥3 → 1 ("omzeeet", "pendapataaan")
	t = t.replace(/([a-z])\1{2,}/g, '$1');
	// kata dempet dengan angka: "tanggal11" → "tanggal 11", "11nov" → "11 nov", "3hari" → "3 hari"
	t = t.replace(/\b([a-z]{3,})(\d)/g, '$1 $2');
	t = t.replace(new RegExp(`(\\d)(${BULAN_POLA}|hari|bulan|minggu|tahun)\\b`, 'g'), '$1 $2');
	// angka dalam kata
	const sebelumAngka = t;
	t = angkaDariKata(t);
	if (t !== sebelumAngka) koreksi.push({ dari: 'angka dalam kata', ke: 'angka' });
	t = hitungLusin(t);
	// per kata: singkatan lalu salah ketik
	t = gabungJutaRibu(t)
		.split(' ')
		.map((kata) => {
			const inti = kata.replace(/^[^a-z0-9]+|[^a-z0-9-]+$/g, '');
			if (!inti) return kata;
			const gaul = Object.prototype.hasOwnProperty.call(GAUL, inti) ? GAUL[/** @type {keyof typeof GAUL} */ (inti)] : BERAKHIRAN_NYA.test(inti) ? inti.slice(0, -3) : null;
			if (gaul) return kata.replace(inti, gaul);
			const ganti = Object.prototype.hasOwnProperty.call(SINGKATAN, inti) ? SINGKATAN[/** @type {keyof typeof SINGKATAN} */ (inti)] : koreksiKata(inti);
			if (!ganti || ganti === inti) return kata;
			koreksi.push({ dari: inti, ke: ganti });
			return kata.replace(inti, ganti);
		})
		.join(' ');
	return { teks: satukanTanya(t), koreksi };
}

/* ─────────────────────────── Tebak maksud untuk tanya balik ─────────────────────────── */

const MAKSUD = [
	{ kunci: ['omzet', 'pendapatan', 'pemasukan', 'penjualan', 'penghasilan', 'laku', 'untung'], pilihan: 'Berapa omzet hari ini?' },
	{ kunci: ['pengeluaran', 'biaya', 'belanja', 'keluar', 'beban'], pilihan: 'Pengeluaran bulan ini berapa?' },
	{ kunci: ['catat', 'catatkan', 'input', 'tambah', 'masukkan', 'transaksi'], pilihan: 'Cara mencatat transaksi lewat chat' },
	{ kunci: ['stok', 'habis', 'menipis', 'restock', 'persediaan', 'barang'], pilihan: 'Apa saja yang perlu di-restock?' },
	{ kunci: ['terlaris', 'laris', 'favorit', 'produk', 'menu'], pilihan: 'Produk terlaris bulan ini' },
	{ kunci: ['kesehatan', 'sehat', 'kondisi', 'analisis', 'evaluasi'], pilihan: 'Cek kesehatan usaha' },
	{ kunci: ['riwayat', 'laporan', 'mutasi', 'rekap', 'catatan'], pilihan: 'Lihat riwayat transaksi' },
	{ kunci: ['saldo', 'kas', 'uang', 'modal'], pilihan: 'Berapa saldo kas sekarang?' }
];
const BAWAAN = ['Berapa omzet hari ini?', 'Cara mencatat transaksi lewat chat', 'Apa saja yang perlu di-restock?', 'Cek kesehatan usaha'];

/**
 * Pilihan maksud yang paling mirip dengan kata-kata di pesan (2–4 opsi).
 * @param {string} teks  sebaiknya sudah dinormalisasi
 */
export function tebakMaksud(teks) {
	const kata = String(teks || '').toLowerCase().split(/[^a-z]+/).filter((k) => k.length >= 3);
	const skor = MAKSUD.map((m) => {
		let s = 0;
		for (const k of kata) {
			for (const c of m.kunci) {
				const mirip = 1 - jarakEdit(k, c) / Math.max(k.length, c.length);
				if (mirip > s) s = mirip;
			}
		}
		return { pilihan: m.pilihan, s };
	})
		.filter((x) => x.s >= 0.6)
		.sort((a, b) => b.s - a.s)
		.map((x) => x.pilihan);
	return [...new Set([...skor, ...BAWAAN])].slice(0, 4);
}

/**
 * Pesan yang hampir pasti tidak dipahami: pendek dan sebagian besar katanya tidak dikenal.
 * @param {string} teksNormal
 */
export function tidakDikenali(teksNormal) {
	const kata = String(teksNormal || '').toLowerCase().split(/\s+/).filter(Boolean);
	if (!kata.length || kata.length > 6) return false;
	const dikenal = kata.filter((k) => /\d/.test(k) || KATA_UMUM.has(k) || KOSAKATA.includes(k) || Object.values(SINGKATAN).includes(k));
	return dikenal.length / kata.length < 0.5;
}

/**
 * Pilihan dari jawaban model: baris terakhir "PILIHAN: a | b | c" → daftar opsi, dan teks tanpa baris itu.
 * @param {string} balasan
 */
export function ambilPilihan(balasan) {
	const m = /\n?\s*PILIHAN\s*:\s*(.+)\s*$/i.exec(String(balasan || ''));
	if (!m) return { teks: balasan, pilihan: /** @type {string[]} */ ([]) };
	const pilihan = m[1]
		.split('|')
		.map((s) => s.replace(/^[\s"'*-]+|[\s"'*]+$/g, '').trim())
		.filter((s) => s.length >= 2 && s.length <= 80)
		.slice(0, 4);
	return { teks: String(balasan).slice(0, m.index).trim(), pilihan };
}
