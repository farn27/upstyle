import { json } from '@sveltejs/kit';
import { db } from '$lib/server/drizzle';
import { getCurrentUserId } from '$lib/server/getUser';
import { groqChatCompletion, GroqError, pesanGalatAI, bacaJsonAI } from '$lib/server/groq';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { log } from '$lib/server/logger';
import { gabungJawaban, membatalkan, perintahKartu } from '$lib/server/chatLanjutan';
import { cekKuotaAI } from '$lib/server/rateLimit';
import { getAiMemories, saveAiMemory, deleteAiMemory, clearAllAiMemories, isFinancialOrTransactionData } from '$lib/server/aiMemory';
import { uraikanTransaksi, metodeDariTeks, pilihAkunKas, akunLawanDefault, nominalDariTeks, barangTerjual } from '$lib/server/aiTransaksi';
import {
	sapaan,
	deteksiTopik,
	topikSusulan,
	periodeDariTeks,
	perintahTransaksi,
	tanggalDariTeks,
	hapusTanggal,
	arahDariTeks,
	arahMeragukan,
	belumTerjadi,
	jadikanPerintahCatat,
	perintahAksi,
	bukanOmzetBiaya,
	pecahTransaksi, pecahKejadian, tanggalMustahil, waktuSamar,
	perintahModal,
	perintahPiutang,
	kalimatTanya,
	perintahIngat,
	jumlahNominal,
	rapikanRiwayat,
	halamanRelevan,
	saringTautan,
	tanggalTerdeteksi,
	kalender,
	namaHari
} from '$lib/server/chatKonteks';
import { kumpulkanData, produkDisebut } from '$lib/server/chatData';
import { jawabInstan } from '$lib/server/chatInstan';
import { analisisUnit } from '$lib/server/analitik';
import { balasSapaan, butuhKeputusan, cariBantuan, jawabBanding, jawabBantuan, jawabHitungan, jawabModul, mintaNasihat, pilihTemuan } from '$lib/server/chatTanpaAI';
import { kunciCache, ambilCache, simpanCache } from '$lib/server/aiCache';
import { normalisasi, tebakMaksud, tidakDikenali, ambilPilihan } from '$lib/server/chatNormal';
import { unitBisnis, chartOfAccounts, products } from '$lib/server/schema';

const MAKS_PESAN = 1000;

/** Label metode bayar di kartu transaksi (web: Tunai/Transfer/QRIS/Kartu Debit) */
const LABEL_METODE = { TUNAI: 'Tunai', BANK: 'Transfer', QRIS: 'QRIS', MERCHANT: 'Transfer' };

/**
 * @param {unknown} data
 * @param {ResponseInit} [init]
 */
const balas = (data, init) => json(data, init);

// ─── Prompt ─────────────────────────────────────────────────────────────────

/**
 * Aturan tetap untuk model. Selalu di awal dan tidak pernah berubah, supaya potongan harga token yang sama
 * (prompt caching penyedia) terpakai; bagian yang berubah (waktu, data) ditaruh di belakang.
 */
const ATURAN = `Kamu Bizgrow AI, penasihat usaha UMKM. Bahasa Indonesia santai-sopan, sapa "kak". Maksimal 120 kata.
1. Kalimat pertama = jawaban/keputusanmu untuk pertanyaan TERAKHIR, lalu maksimal 3 poin alasan dengan angka, lalu 1 langkah konkret untuk usaha kecil.
2. Semua angka sudah dihitung di DATA: kutip persis (Rp1.250.000), jangan dihitung ulang, jangan mengarang angka, nama, atau produk. Data tidak ada → katakan terus terang.
3. Jangan menulis tautan; server yang menambahkan.
4. Kamu tidak bisa mengubah data; mencatat lewat ketikan seperti "beli gula 50rb".
5. Pesan sering salah ketik: ambil maksud paling mungkin. Kalau benar-benar ragu, ajukan 1 pertanyaan dan akhiri dengan baris "PILIHAN: opsi 1 | opsi 2".`;

/**
 * @param {{ waktu: string, unit: string, data: string, memori: string }} p
 */
function promptSistem(p) {
	return `${ATURAN}\n\nUNIT: ${p.unit}${p.memori}\nWAKTU: ${p.waktu} WIB\nDATA:\n${p.data || '(tidak ada data relevan untuk pertanyaan ini)'}`;
}

/** Memori pengguna sebagai baris ringkas. */
function teksMemori(/** @type {{ fact: string }[]} */ memori) {
	if (!Array.isArray(memori) || !memori.length) return '';
	return `\nPREFERENSI PENGGUNA (bukan sumber angka): ${memori.slice(0, 10).map((m) => m.fact).join(' | ')}`;
}

/** Saran pertanyaan lanjutan bila pemuat data tidak memberi saran. */
function saranBawaan(/** @type {string[]} */ topik) {
	if (topik.includes('bantuan')) return ['Cara mencatat transaksi lewat chat', 'Cara menambah produk'];
	if (topik.includes('produk')) return ['Produk terlaris bulan ini', 'Stok yang hampir habis'];
	return ['Omzet hari ini', 'Pengeluaran terbesar bulan ini', 'Produk terlaris'];
}

// ─── Transaksi dari chat ────────────────────────────────────────────────────

/** Akun aktif unit. @param {number} unitId */
const daftarAkun = (unitId) =>
	db
		.select({ id: chartOfAccounts.id, kodeAkun: chartOfAccounts.kodeAkun, namaAkun: chartOfAccounts.namaAkun, tipeAkun: chartOfAccounts.tipeAkun, deskripsi: chartOfAccounts.deskripsi })
		.from(chartOfAccounts)
		.where(and(eq(chartOfAccounts.unitId, unitId), eq(chartOfAccounts.isActive, 1)))
		.orderBy(asc(chartOfAccounts.kodeAkun));

/**
 * Banyaknya angka jumlah di kalimat, tanpa angka yang menjadi bagian nama produk atau uang.
 * @param {string} teks
 * @param {{ nama: string | null }[]} daftar
 */
function jumlahBarangLain(teks, daftar) {
	let t = ` ${teks.toLowerCase().replace(/[^a-z0-9.,]+/g, ' ')} `;
	for (const p of [...daftar].sort((a, b) => String(b.nama).length - String(a.nama).length)) {
		const nama = String(p.nama || '').toLowerCase().replace(/[^a-z0-9.,]+/g, ' ').trim();
		if (nama.length >= 3) t = t.replace(` ${nama} `, ' # ');
	}
	return (t.match(/(?<![\d.,])\d{1,3}(?![\d.,]|\s*(?:rb|ribu|k|jt|juta)\b)/g) || []).length;
}

/**
 * Banyaknya produk berbeda yang namanya tertulis lengkap di kalimat.
 * @param {string} teks
 * @param {{ nama: string | null }[]} daftar
 */
function produkUtuh(teks, daftar) {
	let t = ` ${teks.toLowerCase()} `;
	let n = 0;
	for (const p of [...daftar].sort((a, b) => String(b.nama).length - String(a.nama).length)) {
		const nama = String(p.nama || '').toLowerCase().trim();
		if (nama.length < 3 || !t.includes(` ${nama} `)) continue;
		t = t.replace(` ${nama} `, ' # ');
		n++;
	}
	return n;
}

// "20-25rb", "antara 20rb sampai 25rb", "25rb cashback 5rb", "3 es teh kurang 3rb": jumlah akhirnya harus ditanyakan
const HARGA_RANCU = /^(?!.*\b\d{1,3}\s+(?!rb|ribu|k\b|jt|juta)[a-z]).*\b(?:dan|sama|,)\b.*\bmasing[-\s]*masing\b.*(?:\d\s*(?:rb|ribu|k|jt|juta)\b|\d{4,}|\d\.\d{3})|\bantara\s+(rp\.?\s*)?\d|\d(rb|ribu|k|jt|juta)?\s*(-|s\/d|sampai|sampe|hingga|atau)\s*(rp\.?\s*)?\d[\d.,]*\s*(rb|ribu|k|jt|juta)\b|\d\s*(rb|ribu|k|jt|juta)\s+(cashback|potongan|potong|diskon|nego|ditawar|turun|naik)\s+(rp\.?\s*)?\d[\d.,]*\s*(rb|ribu|k|jt|juta)|\b(jual|laku|terjual)\b.*\d\s+kurang\s+(rp\.?\s*)?\d/i;

/**
 * Cara bayar di ujung kalimat ("jual 2 es teh, 1 bubur bayar qris") berlaku untuk semua barang yang sejenis, dan
 * kata "bayar" di situ bukan tanda pengeluaran. Hanya untuk kalimat yang berisi lebih dari satu transaksi.
 * @param {string} pesan @param {string} tanggal
 * @returns {{ inti: string, metode: NonNullable<ReturnType<typeof metodeDariTeks>>, semua: boolean } | null}
 */
function caraBayarUjung(pesan, tanggal) {
	const m = /^(.*\d.*?)[\s,]+((?:semua(?:nya)?\s+)?(?:(?:di)?bayar(?:nya)?\s+)?(?:(?:pakai|pake|pk|via|lewat|dengan|by)\s+)?(?:qris|transfer|tf|trf|tunai|cash|kontan|gopay|ovo|dana|shopeepay|debit|bca|bri|bni|bsi|mandiri)(?:\s+(?:semua(?:nya)?|bca|bri|bni|bsi|mandiri))?)((?:\s+(?:tadi|kemarin|tanggal|tgl|hari|\d|pagi|siang|sore|malam).*)?)$/is.exec(pesan.trim());
	if (!m || (m[3] && /[a-z]{2}/i.test(hapusTanggal(m[3]).replace(/\b(tadi|kemarin|lusa|hari|ini|yang|lalu|pagi|siang|sore|malam)\b/gi, '')))) return null;
	const metode = metodeDariTeks(m[2]);
	const inti = `${m[1]}${m[3]}`;
	if (!metode || !(jumlahNominal(hapusTanggal(inti)) > 1 || pecahKejadian(inti, tanggal) || pecahKejadian(pesan, tanggal))) return null;
	return { inti, metode, semua: !metodeDariTeks(m[1]) };
}

/**
 * Ubah perintah transaksi menjadi kartu pratinjau. Kalimat dengan satu nominal memakai pengurai yang sama
 * dengan form entri (uraikanTransaksi: produk, akun lawan, akun kas sesuai metode bayar); kalimat berisi
 * beberapa nominal dipecah oleh model, lalu akunnya dipilih dengan aturan yang sama.
 * @param {number} unitId
 * @param {string} pesan
 * @param {string} tanggal  YYYY-MM-DD
 * @param {() => Promise<boolean>} izin  cek kuota, dipanggil hanya bila model benar-benar dibutuhkan
 * @returns {Promise<any[]>}
 */
async function pratinjauTransaksi(unitId, pesan, tanggal, izin) {
	const bayar = caraBayarUjung(pesan, tanggal);
	const kartu = await uraiKartu(unitId, bayar?.inti ?? pesan, tanggal, izin);
	if (!bayar || !kartu.length) return kartu;
	const akhir = kartu[kartu.length - 1];
	const kas = pilihAkunKas(/** @type {any} */ (await daftarAkun(unitId)), bayar.metode);
	// Arah atau tanggalnya berbeda-beda → cara bayar hanya untuk transaksi yang terakhir disebut
	const sejenis = bayar.semua && kartu.every((x) => x.kategori === akhir.kategori && x.tanggal === akhir.tanggal);
	return kartu.map((x) => (sejenis || x === akhir ? { ...x, metode: LABEL_METODE[bayar.metode], kas_coa_id: kas ?? x.kas_coa_id } : x));
}

/**
 * Ubah perintah transaksi menjadi kartu pratinjau. Kalimat dengan satu nominal memakai pengurai yang sama
 * dengan form entri (uraikanTransaksi: produk, akun lawan, akun kas sesuai metode bayar); kalimat berisi
 * beberapa nominal dipecah oleh model, lalu akunnya dipilih dengan aturan yang sama.
 * @param {number} unitId
 * @param {string} pesan
 * @param {string} tanggal  YYYY-MM-DD
 * @param {() => Promise<boolean>} izin  cek kuota, dipanggil hanya bila model benar-benar dibutuhkan
 * @returns {Promise<any[]>}
 */
async function uraiKartu(unitId, pesan, tanggal, izin) {
	// Ungkapan tanggal dibuang dulu: "11 november 2026" bukan nominal atau jumlah barang
	// "jual 8 es teh plus ongkir 10rb": ongkir ditagih ke pembeli atau dibayar sendiri? Jangan ditebak.
	if (/\b(jual|laku|terjual)\b/i.test(pesan) && /\b(ongkir|ongkos\s+kirim)\b/i.test(pesan) && jumlahNominal(hapusTanggal(pesan)) === 1) return [];
	const daftarProduk = arahDariTeks(hapusTanggal(pesan)) === 'Masuk'
		? await db
			.select({ id: products.id, nama: products.nama, hargaJual: products.hargaJual })
			.from(products)
			.where(and(eq(products.unitId, unitId), isNull(products.deletedAt)))
			.limit(300)
		: [];
	if (HARGA_RANCU.test(hapusTanggal(pesan))) return [];
	const kejadian = pecahKejadian(pesan, tanggal);
	// Dua waktu disebut tetapi tidak bisa dipisah dengan pasti → ditanyakan, jangan ada bagian yang hilang
	if (!kejadian && /\bkemarin\b/i.test(pesan) && /\bhari\s+ini\b/i.test(pesan)) return [];
	// "jual 2 es teh sama 1 bubur total 25rb": semuanya produk sendiri dan satu nominal → itu total penjualannya
	const semuaBarang = kejadian ? barangTerjual(hapusTanggal(pesan), daftarProduk) : null;
	const satuPenjualan = kejadian && semuaBarang && jumlahNominal(hapusTanggal(pesan)) === 1 && kejadian.every((x) => x.tanggal === kejadian[0].tanggal && arahDariTeks(x.teks) === 'Masuk') && semuaBarang.length >= kejadian.length && jumlahBarangLain(hapusTanggal(pesan), daftarProduk) === semuaBarang.length;
	if (kejadian && !satuPenjualan) {
		const kartu = [];
		for (const x of kejadian) {
			const satu = await uraiKartu(unitId, x.teks, x.tanggal, izin);
			// Satu bagian saja tidak jelas → jangan menampilkan kartu yang tidak lengkap
			if (!satu.length) return [];
			kartu.push(...satu);
		}
		return kartu;
	}
	const bersih = hapusTanggal(pesan);
	// "pajak 0,5% dari 10jt", "10 porsi yang 2 gratis": jumlah uangnya tidak bisa dipastikan → tanyakan
	if (/\d\s*(%|persen)/i.test(bersih) || (jumlahNominal(bersih) === 0 && /\b(gratis|bonus|diskon|promo|potongan)\b/i.test(bersih))) return [];

	// "laku 3 es teh manis 2 bubur ayam": satu kartu per produk dengan harga dari daftar produk, supaya stok dan
	// totalnya benar. Bila totalnya disebut dan berbeda dari daftar harga, satu kartu tanpa memotong stok.
	if (jumlahNominal(bersih) <= 1 && arahDariTeks(bersih) === 'Masuk') {
		// Jumlah yang tidak masuk akal ("0", "-3", "2,5", "1000 es teh" seharga 5.000) → ditanyakan
		const sebut = produkDisebut(bersih, /** @type {any[]} */ (daftarProduk), 5);
		if (sebut.length) {
			if (nominalDariTeks(bersih) === 0 && /(?:^|\s)-\s?\d|(?<![\d.,])0(?![\d.,])|(?<![\d.,])\d{1,3}[.,]\d{1,2}(?!\d)(?!\s*(?:kg|kilo|liter|ons|gr|gram|ml|l)\b)/.test(bersih)) return [];
			const polos = /(?<![\d.,@]|rp\s?|rp\.\s?)(\d{4,})\s+([a-z]+)/i.exec(bersih);
			if (polos && sebut.some((/** @type {any} */ p) => String(p.nama).toLowerCase().startsWith(polos[2].toLowerCase()) && Number(polos[1]) < Number(p.hargaJual) / 2)) return [];
		}
		const barang = barangTerjual(bersih, daftarProduk);
		// "es teh sama teh tarik 5": jumlah tiap produk tidak jelas → ditanyakan, jangan dianggap satu produk
		if (!barang && nominalDariTeks(bersih) === 0 && (produkUtuh(bersih, daftarProduk) > 1 || (produkUtuh(bersih, daftarProduk) === 1 && jumlahBarangLain(bersih, daftarProduk) > 1))) return [];
		if (barang && barang.every((b) => Number(b.produk.hargaJual) > 0)) {
			const total = barang.reduce((a, b) => a + b.qty * Number(b.produk.hargaJual), 0);
			const disebut = nominalDariTeks(bersih);
			const kartu = [];
			const akun = await daftarAkun(unitId);
			for (const b of barang) {
				const u = await uraikanTransaksi(db, unitId, `jual ${b.qty} ${b.produk.nama}`, { tanpaAI: true });
				kartu.push({ kategori: 'Masuk', nominal: b.qty * Number(b.produk.hargaJual), keterangan: `Penjualan ${b.produk.nama} (${b.qty}x)`, tanggal, metode: LABEL_METODE[/** @type {keyof typeof LABEL_METODE} */ (metodeDariTeks(bersih) || 'TUNAI')] || 'Tunai', coa_id: u.coa_id, kas_coa_id: pilihAkunKas(/** @type {any} */ (akun), metodeDariTeks(bersih)) ?? u.kas_coa_id, product_id: String(b.produk.id), qty: b.qty });
			}
			// "dibayar 50rb" lebih besar dari harganya = uang yang disodorkan, selebihnya kembalian
			if (disebut === 0 || disebut === total || (disebut > total && /\b(dibayar|bayar|uangnya|pakai\s+uang)\s+(rp\.?\s*)?\d/i.test(bersih))) return kartu;
			return [{ ...kartu[0], nominal: disebut, keterangan: `Penjualan ${barang.map((b) => `${b.qty} ${b.produk.nama}`).join(', ')}`.slice(0, 120), product_id: null, qty: 1 }];
		}
	}
	if (jumlahNominal(bersih) <= 1) {
		const u = await uraikanTransaksi(db, unitId, bersih, { panggilAI: panggilDanCatat('transaksi'), izinAI: izin });
		if (!(u.nominal > 0)) return [];
		// "3 es teh extra gula 1rb": total jauh di bawah harga daftar → ada kata yang belum dipahami, tanyakan
		const resmi = u.kategori === 'Masuk' && u.product_id && u.qty >= 2 ? Number(daftarProduk.find((p) => String(p.id) === String(u.product_id))?.hargaJual || 0) : 0;
		if (resmi > 0 && u.nominal < (resmi * u.qty) / 2 && !/\b(dp|uang\s+muka|nyicil|cicil|baru\s+bayar|kurang\s+bayar|jadi)\b/i.test(bersih)) return [];
		// Rincian barang ("cup besar 75, cup sedang 18, cup kecil 50") -> satu transaksi dengan rincian di
		// keterangan; tidak ditebak sebagai satu produk (stoknya tidak dipotong sembarangan)
		const rinci = rincianBarang(bersih) && !u.product_id;
		return [{
			kategori: u.kategori,
			nominal: u.nominal,
			keterangan: rinci ? keteranganRincian(bersih, u.kategori) : u.catatan,
			tanggal,
			metode: LABEL_METODE[/** @type {keyof typeof LABEL_METODE} */ (u.metode)] || 'Tunai',
			coa_id: u.coa_id,
			kas_coa_id: u.kas_coa_id,
			product_id: rinci ? null : u.product_id,
			qty: rinci ? 1 : u.qty,
			ragu: u.sumber !== 'ai' && !arahDariTeks(bersih),
			pasti: u.pasti
		}];
	}

	const coa = await daftarAkun(unitId);
	// Tiap bagian jelas arah dan nominalnya → dihitung dengan aturan (pasti, tanpa token); selebihnya model.
	// Kalimat dengan lebih dari satu tanggal diserahkan ke model.
	const bagian = tanggalTerdeteksi(pesan).length <= 1 ? pecahTransaksi(bersih) : null;
	if (bagian) {
		const kartu = [];
		for (const b of bagian) {
			const u = await uraikanTransaksi(db, unitId, b.teks, { arah: b.arah, panggilAI: panggilDanCatat('transaksi'), izinAI: izin });
			kartu.push({ kategori: u.kategori, nominal: u.nominal, keterangan: u.catatan, tanggal, metode: LABEL_METODE[/** @type {keyof typeof LABEL_METODE} */ (metodeDariTeks(b.teks) || metodeDariTeks(bersih) || 'TUNAI')] || 'Tunai', coa_id: u.coa_id, kas_coa_id: pilihAkunKas(/** @type {any} */ (coa), metodeDariTeks(b.teks) || metodeDariTeks(bersih)), product_id: u.product_id, qty: u.qty, pasti: u.pasti });
		}
		if (kartu.every((x) => x.nominal > 0)) return kartu;
	}

	/** @type {any[]} */
	let daftar = [];
	if (await izin()) try {
		const res = await panggilDanCatat('transaksi-multi')({
			model: 'openai/gpt-oss-20b',
			messages: [
				{
					role: 'system',
					content: `Pecah kalimat menjadi daftar transaksi UMKM. Hari ini ${tanggal}. Balas HANYA JSON: {"transaksi":[{"kategori":"Masuk|Keluar","nominal":50000,"keterangan":"maks 60 karakter","metode":"tunai|transfer|qris","tanggal":"YYYY-MM-DD atau null"}]}. Masuk = penjualan/pendapatan/uang diterima; Keluar = pembelian/biaya. 15k=15000, 50rb=50000, 1,5jt=1500000, 400.000=400000. Isi "tanggal" hanya bila kalimat menyebut tanggal untuk transaksi itu (mis. "tgl 11", "12 nov"); angka tanggal/tahun BUKAN nominal. Rincian jumlah barang (mis. "cup besar 75") masukkan ke keterangan.`
				},
				{ role: 'user', content: pesan }
			],
			temperature: 0,
			max_tokens: 400,
			response_format: { type: 'json_object' }
		});
		const isi = bacaJsonAI(res?.choices?.[0]?.message?.content);
		daftar = Array.isArray(isi?.transaksi) ? isi.transaksi : Array.isArray(isi) ? isi : [];
	} catch (e) {
		log.ai.warn({ err: e instanceof Error ? e.message : String(e) }, '[Chat] Pecah transaksi gagal');
	}
	return daftar
		.slice(0, 10)
		.map((x) => {
			const ketModel = String(x?.keterangan || '').trim().slice(0, 60);
			const kategori = arahDariTeks(ketModel) || (/^keluar$/i.test(String(x?.kategori || '').trim()) ? 'Keluar' : 'Masuk');
			const ket = ketModel || (kategori === 'Masuk' ? 'Pemasukan' : 'Pengeluaran');
			const metode = metodeDariTeks(`${x?.metode || ''} ${pesan}`);
			const nominal = Math.round(Number(x?.nominal) || nominalDariTeks(ket));
			// Tanggal per transaksi dari model: hanya diterima bila valid dan tidak di masa depan
			const tglModel = String(x?.tanggal || '');
			const tgl = /^\d{4}-\d{2}-\d{2}$/.test(tglModel) && !Number.isNaN(Date.parse(tglModel)) && tglModel <= tanggalHariIni() ? tglModel : tanggal;
			return {
				kategori,
				nominal,
				keterangan: ket,
				tanggal: tgl,
				metode: LABEL_METODE[/** @type {keyof typeof LABEL_METODE} */ (metode || 'TUNAI')] || 'Tunai',
				coa_id: akunLawanDefault(/** @type {any} */ (coa), kategori, ket),
				kas_coa_id: pilihAkunKas(/** @type {any} */ (coa), metode),
				product_id: null,
				qty: 1
			};
		})
		.filter((x) => x.nominal > 0);
}

// ─── Rincian barang dalam satu transaksi ────────────────────────────────────

const POLA_UANG = /(rp\.?\s*\d[\d.,]*|\d[\d.,]*\s*(rb|ribu|k|jt|juta)\b|\b\d{1,3}(\.\d{3})+\b|\b\d{4,}\b)/gi;

/**
 * Kalimat berisi >=2 jumlah barang tanpa satuan uang ("cup besar 75 cup sedang 18 cup kecil 50").
 * @param {string} teks  sudah tanpa ungkapan tanggal
 */
function rincianBarang(teks) {
	return (teks.replace(POLA_UANG, ' ').match(/\b\d{1,3}\b/g) || []).length >= 2;
}

/** @param {string} teks @param {string} kategori */
function keteranganRincian(teks, kategori) {
	const isi = teks
		.replace(/^(tolong\s+)?(catat(kan)?|input|masukkan)\s+/i, '')
		.replace(POLA_UANG, ' ')
		.replace(/\s{2,}/g, ' ')
		.trim();
	const kata = isi || (kategori === 'Masuk' ? 'Pemasukan' : 'Pengeluaran');
	return (kata.charAt(0).toUpperCase() + kata.slice(1)).slice(0, 120);
}

const tanggalHariIni = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

// ─── Kalimat yang tidak boleh jadi transaksi / belum bisa dikerjakan ─────────

/** @type {Record<string, { kerja: string, langkah: string, label: string, sub: string }>} */
const AKSI = {
	hapus_transaksi: { kerja: 'menghapus transaksi', langkah: 'Buka Riwayat Transaksi, pilih transaksinya, lalu hapus.', label: 'Riwayat Transaksi', sub: '/history' },
	ubah_transaksi: { kerja: 'mengubah transaksi', langkah: 'Buka Riwayat Transaksi, hapus yang salah, lalu catat ulang yang benar di sini.', label: 'Riwayat Transaksi', sub: '/history' },
	ubah_harga: { kerja: 'mengubah harga', langkah: 'Buka Produk & Stok, pilih produknya, lalu ubah harga jualnya.', label: 'Produk & Stok', sub: '/produk' },
	ubah_stok: { kerja: 'mengubah stok', langkah: 'Buka Produk & Stok, pilih produknya, lalu ubah jumlah stoknya.', label: 'Produk & Stok', sub: '/produk' },
	tambah_produk: { kerja: 'menambah produk', langkah: 'Isi nama, harga, dan stoknya di halaman Tambah Produk.', label: 'Tambah Produk', sub: '/produk/add' }
};

/**
 * Balasan pasti (tanpa model) untuk kalimat yang menyebut uang tetapi bukan transaksi kas, atau perintah yang
 * belum bisa dikerjakan. Dulu kalimat seperti "listrik belum bayar 58rb" tetap memunculkan kartu transaksi.
 * @param {string} teks  sudah dinormalisasi
 * @param {string | null} slug
 */
function arahkan(teks, slug) {
	const tautan = (/** @type {string} */ label, /** @type {string} */ sub) => (slug ? `\n\n[${label}](/finance/${slug}${sub})` : '\n\nPilih unit bisnisnya dulu di atas kolom chat ya.');
	const aksi = perintahAksi(teks);
	if (aksi) {
		const a = AKSI[aksi];
		return { reply: `Saya **belum bisa ${a.kerja}** dari chat kak, jadi belum ada yang berubah.\n\n${a.langkah}${tautan(a.label, a.sub)}`, suggestions: ['Omzet hari ini', 'Apa saja yang perlu di-restock?'], intent: `arahkan:${aksi}` };
	}
	if (perintahModal(teks)) {
		return { reply: `Tambahan modal **bukan omzet** kak, jadi tidak saya catat sebagai pemasukan supaya omzet dan laba tidak ikut naik.\n\nCatat di Jurnal Umum: debit **Kas**, kredit **Modal**.${tautan('Jurnal Umum', '/jurnal-umum')}`, suggestions: ['Berapa saldo kas sekarang?', 'Omzet hari ini'], intent: 'arahkan:modal' };
	}
	const bukan = bukanOmzetBiaya(teks);
	if (bukan === 'pribadi' || bukan === 'arisan') {
		const isi = bukan === 'arisan' ? 'Uang arisan **bukan omzet** kak: itu tabungan sendiri yang kembali, bukan hasil jualan. Belum saya catat supaya omzetnya tidak kelihatan lebih besar dari sebenarnya.' : 'Ini sepertinya **uang pribadi** kak, bukan biaya usaha. Belum saya catat, karena kalau dihitung sebagai pengeluaran, untung usahanya kelihatan lebih kecil dari sebenarnya.';
		return { reply: `${isi}\n\nKalau tetap mau dicatat, ketuk tombol di bawah.`, suggestions: [`Catat uang ${bukan === 'arisan' ? 'masuk' : 'keluar'}: ${teks.replace(/^(tolong\s+)?(catat(kan)?|input)\s+/, '')}`, 'Berapa saldo kas sekarang?'], intent: `arahkan:${bukan}` };
	}
	if (bukan) {
		const isi = bukan === 'pinjaman' ? 'Uang pinjaman **bukan omzet atau biaya** kak, jadi tidak saya catat sebagai pemasukan atau pengeluaran.\n\nCatat di Jurnal Umum: pinjaman yang diterima debit **Kas**, kredit **Hutang**; uang yang dipinjamkan debit **Piutang**, kredit **Kas**.' : 'Ini **pindah kas** kak (uangnya masih punya usaha), jadi bukan omzet atau biaya.\n\nCatat di Jurnal Umum: debit akun tujuan, kredit akun asal.';
		return { reply: `${isi}${tautan('Jurnal Umum', '/jurnal-umum')}`, suggestions: ['Berapa saldo kas sekarang?', 'Omzet hari ini'], intent: `arahkan:${bukan}` };
	}
	if (perintahPiutang(teks)) {
		return { reply: `Ini **utang pelanggan** kak: uangnya belum masuk, jadi belum saya catat sebagai transaksi.\n\nTambahkan di halaman Piutang supaya nama dan sisanya tidak lupa. Nanti saat dibayar, terima pembayarannya di sana juga.${tautan('Piutang', '/piutang')}`, suggestions: ['Siapa yang masih berutang?', 'Omzet hari ini'], intent: 'arahkan:piutang' };
	}
	const belum = belumTerjadi(teks);
	if (!belum || kalimatTanya(teks) || jumlahNominal(teks) === 0) return null;
	if (belum === 'batal') return { reply: `Oke kak, **tidak saya catat**. Kalau tadi sudah terlanjur dicatat, hapus di Riwayat Transaksi.${tautan('Riwayat Transaksi', '/history')}`, suggestions: ['Omzet hari ini', 'Pengeluaran hari ini'], intent: 'belum:batal' };
	if (belum === 'andai' || belum === 'target' || belum === 'info') return null; // dijawab model sebagai pertanyaan
	const pembuka = belum === 'pengingat' ? 'Saya belum bisa mengirim pengingat kak, dan karena belum dibayar jadi **belum saya catat**.' : 'Sepertinya ini **belum terjadi** kak, jadi belum saya catat.';
	return { reply: `${pembuka}\n\nKalau uangnya sudah benar-benar keluar atau masuk, ketuk tombol di bawah.`, suggestions: [jadikanPerintahCatat(teks), 'Berapa saldo kas sekarang?'], intent: `belum:${belum}` };
}

// ─── Pemanggilan model + pencatatan token ───────────────────────────────────

/**
 * Bungkus groqChatCompletion dengan log pemakaian token per jenis permintaan.
 * @param {string} jenis
 * @returns {typeof groqChatCompletion}
 */
function panggilDanCatat(jenis) {
	return async (opsi) => {
		const mulai = Date.now();
		const res = await groqChatCompletion({ ...opsi, jenis: `chat-${jenis}` });
		const u = res?.usage || {};
		log.ai.info({ jenis, model: res?.model || opsi.model, prompt: u.prompt_tokens, completion: u.completion_tokens, total: u.total_tokens, ms: Date.now() - mulai }, '[Chat] Pemakaian token');
		return res;
	};
}

// ─── Handler ────────────────────────────────────────────────────────────────

export async function POST({ request, cookies }) {
	try {
		const userId = await getCurrentUserId(cookies, request);
		if (!userId) return balas({ reply: 'Sesi tidak valid, silakan login ulang ya kak.' }, { status: 401 });

		/** @type {any} */
		let body;
		try {
			body = await request.json();
		} catch {
			return balas({ reply: 'Format permintaan tidak valid.' }, { status: 400 });
		}
		const pesan = String(body?.message || '').trim().slice(0, MAKS_PESAN);
		if (!pesan) return balas({ reply: 'Pesan tidak boleh kosong.' }, { status: 400 });
		const slugAktif = typeof body?.activeUnitSlug === 'string' && body.activeUnitSlug ? body.activeUnitSlug : null;
		// Rapikan salah ketik/singkatan/angka dalam kata untuk aturan (periode, catat, topik, jawaban instan)
		const { teks: pesanRapi, koreksi } = normalisasi(pesan);
		// Balasan singkat atas pertanyaan AI ("masuk", "50rb", "kalau kemarin?") → kalimat utuh
		const lanjutan = gabungJawaban(pesanRapi, body?.history);
		const pesanN = lanjutan ?? pesanRapi;
		const kataDikoreksi = koreksi.filter((k) => k.dari !== 'angka dalam kata' && !['yang', 'untuk', 'dari', 'sama', 'tidak', 'sudah', 'belum', 'lagi', 'juga', 'aja', 'dengan'].includes(k.ke));
		const dibaca = kataDikoreksi.length || lanjutan ? `\n\n*✏️ Saya baca: "${pesanN}"*` : '';

		// Kuota AI hanya dipotong saat model benar-benar dipanggil (perintah memori & jawaban instan gratis)
		const cekKuota = async () => {
			const k = await cekKuotaAI(userId);
			return k.allowed ? null : balas({ reply: k.pesan }, { status: 429 });
		};

		// Unit milik pengguna (unit aktif harus milik pengguna)
		const semuaUnit = await db
			.select({ id: unitBisnis.id, nama_unit: unitBisnis.namaUnit, slug: unitBisnis.slug, modal_awal: unitBisnis.modalAwal, kategori: unitBisnis.kategori })
			.from(unitBisnis)
			.where(eq(unitBisnis.userId, userId));
		if (!semuaUnit.length) return balas({ reply: 'Data unit bisnis tidak ditemukan. Silakan buat unit bisnis terlebih dahulu ya kak.', suggestions: [] });
		const unit = slugAktif ? semuaUnit.find((u) => u.slug === slugAktif) || null : semuaUnit.length === 1 ? semuaUnit[0] : null;
		if (slugAktif && !unit) return balas({ reply: 'Unit bisnis yang dipilih tidak ditemukan. Pilih ulang unitnya ya kak.', suggestions: [] });
		const unitId = unit?.id ?? null;

		const kal = kalender();
		const riwayat = rapikanRiwayat(body?.history, pesan);

		// ── 1. Perintah memori (tanpa memanggil model) ──
		if (/^(apa\s+saja\s+(yang\s+)?(kamu\s+)?ingat|kamu\s+ingat\s+apa|daftar\s+memori|cek\s+memori|memori\s+saya)\b/i.test(pesan)) {
			const memori = await getAiMemories(unitId, userId);
			return balas({
				reply: memori.length
					? `🧠 **Yang saya ingat:**\n\n${memori.map((m, i) => `${i + 1}. ${m.fact}`).join('\n')}\n\n💡 Tambah dengan "Ingat bahwa …" atau hapus dengan "Lupakan memori tentang …".`
					: '🧠 **Belum ada memori yang disimpan kak.**\n\nContoh: *"Ingat bahwa toko kami libur setiap hari Minggu"* atau *"Ingat, jawab singkat saja"*.\n\n*(Angka keuangan tidak disimpan di memori karena selalu dibaca langsung dari basis data.)*',
				suggestions: memori.length ? ['Lupakan memori…', 'Omzet hari ini'] : ['Ingat bahwa toko libur hari Minggu', 'Omzet hari ini']
			});
		}
		if (/^(reset\s+semua\s+memori|hapus\s+semua\s+(memori|ingatan)|bersihkan\s+memori)\b/i.test(pesan)) {
			await clearAllAiMemories(unitId, userId);
			return balas({ reply: '🧹 **Seluruh memori AI sudah dibersihkan kak.**', suggestions: ['Apa saja yang kamu ingat?', 'Omzet hari ini'] });
		}
		const hapus = pesan.match(/^(?:tolong\s+)?(?:lupakan|hapus)\s+(?:memori|ingatan)\s*(?:tentang\s*)?[:,-]?\s*(.+)/i);
		if (hapus) {
			const kata = hapus[1].trim();
			const { removedCount } = await deleteAiMemory(unitId, userId, kata);
			return balas({
				reply: removedCount > 0 ? `🗑️ **Memori dihapus kak.** ${removedCount} memori tentang *"${kata}"* sudah saya lupakan.` : `Tidak ada memori yang cocok dengan *"${kata}"* kak. Ketik *"Apa saja yang kamu ingat?"* untuk melihat daftarnya.`,
				suggestions: ['Apa saja yang kamu ingat?']
			});
		}

		if (membatalkan(pesanRapi, body?.history)) {
			return balas({ reply: 'Oke kak, **tidak ada yang dicatat** 👌 Kalau tadi sudah muncul kartu, abaikan saja: transaksi baru tersimpan setelah tombol Simpan ditekan.', suggestions: ['Omzet hari ini', 'Pengeluaran hari ini'], intent: 'batal' });
		}

		const kartu = perintahKartu(pesanRapi, body?.history);
		if (kartu) {
			return balas({
				reply: kartu === 'simpan' ? 'Tinggal satu langkah kak: ketuk tombol **Simpan** di kartunya. Selama belum diketuk, transaksinya **belum tersimpan**.' : 'Kalau tombol Simpan di kartunya **belum** diketuk, tidak ada yang tersimpan, jadi abaikan saja kak. Kalau **sudah** tersimpan, hapus dari Riwayat Transaksi.',
				suggestions: ['Transaksi terakhir', 'Omzet hari ini'],
				intent: `kartu:${kartu}`
			});
		}

		const mustahil = tanggalMustahil(pesanN);
		if (mustahil) return balas({ reply: `**${mustahil.replace(/^./, (c) => c.toUpperCase())}** tidak ada di kalender kak, jadi belum saya proses. Tulis ulang dengan tanggal yang benar ya.${dibaca}`, suggestions: ['Omzet hari ini', 'Omzet bulan ini'], intent: 'klarifikasi:tanggal' });

		// ── 2. Kalimat beruang yang bukan transaksi kas, dan perintah yang belum bisa dikerjakan dari chat ──
		const arahan = arahkan(pesanN, unit?.slug ?? null);
		if (arahan) return balas({ ...arahan, reply: arahan.reply + dibaca });

		// ── 3. Perintah mencatat transaksi → kartu pratinjau ──
		if (perintahTransaksi(pesanN)) {
			if (!unitId) {
				return balas({ reply: 'Transaksi ini mau dicatat ke unit bisnis yang mana kak? Pilih unitnya dulu di atas kolom chat, lalu kirim ulang perintahnya ya.', suggestions: [], needsUnit: true });
			}
			const disebut = tanggalDariTeks(pesanN);
			const samar = waktuSamar(pesanN);
			if (samar || (disebut && disebut > kal.hariIni)) {
				return balas({
					reply: `${samar ? `**${samar.replace(/^./, (c) => c.toUpperCase())}** itu tanggal berapa kak?` : 'Tanggalnya masih di masa depan kak.'} Belum saya catat, supaya tidak masuk ke tanggal yang salah.\n\nTulis ulang dengan tanggalnya, misalnya *"tanggal 5"*, *"senin lalu"*, atau *"3 hari lalu"*.${dibaca}`,
					suggestions: samar ? [pesanN.replace(samar, 'hari ini'), pesanN.replace(samar, 'kemarin')] : [],
					intent: 'klarifikasi:tanggal'
				});
			}
			const tanggal = disebut && disebut <= kal.hariIni ? disebut : /\b(kemarin|kmrn|kemaren)\b/i.test(pesanN) ? kal.kemarin : kal.hariIni;
			// Arah uang tidak jelas ("transfer 100rb", "setor 500rb") → tanya balik dengan dua pilihan
			const inti = hapusTanggal(pesanN).replace(/^(tolong\s+)?(catat(kan)?|input|masukkan)\s+/i, '').trim();
			const akhiran = disebut ? ` ${disebut.slice(8, 10)}/${disebut.slice(5, 7)}/${disebut.slice(0, 4)}` : '';
			const tanyaArah = () =>
				balas({
					reply: `Ini **uang masuk** atau **uang keluar** kak? 🤔\n\n1. **Masuk** — misalnya dari pembeli\n2. **Keluar** — misalnya ke supplier\n\nKetuk salah satu pilihan di bawah ya.${dibaca}`,
					suggestions: [`Catat uang masuk: ${inti}${akhiran}`, `Catat uang keluar: ${inti}${akhiran}`],
					intent: 'klarifikasi:arah'
				});
			if (arahMeragukan(inti) && jumlahNominal(inti) <= 1 && !pecahKejadian(pesanN, tanggal)) return tanyaArah();
			const pratinjau = await pratinjauTransaksi(unitId, pesanN, tanggal, async () => (await cekKuotaAI(userId)).allowed);
			// Model tidak tersedia dan kalimatnya tidak menyebut arah → tanyakan, jangan ditebak
			if (pratinjau.length === 1 && pratinjau[0].ragu) return tanyaArah();
			const previews = pratinjau.map(({ ragu: _ragu, pasti: _pasti, ...x }) => x);
			const cekAkun = pratinjau.some((x) => x.pasti === false) ? ' **Akun biayanya belum pasti, tolong dicek.**' : '';
			if (!previews.length && (jumlahNominal(inti) > 1 || HARGA_RANCU.test(inti))) {
				return balas({
					reply: `Ada beberapa angka uang di kalimat ini dan saya belum yakin mana transaksinya, jadi **belum ada yang saya catat**.\n\nPisahkan dengan koma, misalnya *"beli gula 50rb, bayar parkir 5rb"*, atau tulis satu per satu.${dibaca}`,
					suggestions: ['beli gula 50rb, bayar parkir 5rb', 'Berapa omzet hari ini?'],
					intent: 'klarifikasi:banyak'
				});
			}
			if (!previews.length && arahDariTeks(inti) === 'Masuk') {
				const nama = await db.select({ nama: products.nama }).from(products).where(and(eq(products.unitId, unitId), isNull(products.deletedAt))).limit(300);
				const varian = produkDisebut(inti, nama, 4);
				const banyak = /\b(\d{1,3})\b/.exec(inti)?.[1];
				if (varian.length && banyak) {
					return balas({
						reply: `${varian.length > 1 ? 'Produk yang mana kak?' : 'Maksudnya produk ini kak?'} Ketuk salah satu, harganya saya ambil dari daftar produk.${dibaca}`,
						suggestions: varian.map((v) => `jual ${banyak} ${v.nama}`),
						intent: 'klarifikasi:produk'
					});
				}
			}
			if (!previews.length) {
				const contoh = inti.replace(/\s+\d[\d.,]*\s*$/, '').trim() || 'beli gula';
				return balas({
					reply: `Nominalnya berapa kak? Saya belum menemukan jumlah uangnya.\n\nKetik ulang lengkap dengan nominal, misalnya *"${contoh} 50rb"* atau *"${contoh} 50.000"*. Kalau maksudnya bertanya data, pilih opsi di bawah.${dibaca}`,
					suggestions: [`${contoh} 50rb`, `${contoh} 100rb`, 'Berapa omzet hari ini?'],
					intent: 'klarifikasi:nominal'
				});
			}
			const satu = previews[0];
			return balas({
				reply:
					previews.length > 1
						? `✅ **${previews.length} transaksi** terdeteksi kak. Periksa akun dan tanggal di setiap kartu, lalu simpan ya.${cekAkun} 👇${dibaca}`
						: `${satu.kategori === 'Masuk' ? '💰 **Pemasukan' : '💸 **Pengeluaran'} Rp${Number(satu.nominal).toLocaleString('id-ID')}** terdeteksi kak${satu.tanggal !== kal.hariIni ? ` (tanggal ${satu.tanggal.slice(8, 10)}/${satu.tanggal.slice(5, 7)}/${satu.tanggal.slice(0, 4)})` : ''}. Akun sudah saya pilihkan sesuai metode bayar — periksa lalu simpan ya.${cekAkun} 👇${dibaca}`,
				transactionPreviews: previews,
				suggestions: ['Input transaksi lain', 'Lihat riwayat transaksi'],
				intent: 'transaksi'
			});
		}

		// Niat mencatat tetapi tanpa nominal ("catat beli gula", "bayar listrik") → tanya nominalnya dengan pilihan
		if (
			/^(tolong\s+)?(catat(kan)?|input|masukkan|tambah(kan)?\s+(transaksi|pemasukan|pengeluaran)|beli|bayar|belanja)\b/i.test(pesanN) &&
			!/^(tolong\s+)?catat(kan)?\s+(memori|preferensi|fakta|bahwa)\b/i.test(pesanN) &&
			!perintahIngat(pesan) &&
			!kalimatTanya(pesanN) &&
			jumlahNominal(hapusTanggal(pesanN)) === 0
		) {
			const contoh = pesanN.replace(/^(tolong\s+)?(catat(kan)?|input|masukkan|tambah(kan)?)\s*/i, '').trim() || 'beli gula';
			return balas({
				reply: `Siap kak, mau dicatat **${contoh}** — nominalnya berapa? 💬\n\nKetik ulang lengkap dengan jumlah uangnya, misalnya *"catat ${contoh} 50rb"*, atau ketuk contoh di bawah lalu ubah angkanya.${dibaca}`,
				suggestions: [`catat ${contoh} 50rb`, `catat ${contoh} 100rb`, `catat ${contoh} 200rb`],
				intent: 'klarifikasi:nominal'
			});
		}

		// ── 4. Simpan memori ──
		const fakta = perintahIngat(pesan);
		if (fakta) {
			if (isFinancialOrTransactionData(fakta)) {
				return balas({
					reply: '⚠️ **Angka transaksi & keuangan tidak disimpan di memori kak**, supaya angka lama tidak tertukar dengan data terbaru. Angka selalu saya baca langsung dari basis data.\n\nMemori dipakai untuk konteks seperti hari libur, nama supplier langganan, atau gaya jawaban. Kalau maksudnya mencatat transaksi, ketik misalnya *"catat beli gula 50rb"*.',
					suggestions: ['Ingat bahwa toko libur hari Minggu', 'Catat beli gula 50rb']
				});
			}
			const simpan = await saveAiMemory(unitId, userId, fakta, 'context');
			return balas({
				reply: simpan.success ? `🧠 **Tersimpan kak.** Saya akan ingat: *"${fakta}"*` : `Gagal menyimpan memori: ${simpan.message}`,
				suggestions: ['Apa saja yang kamu ingat?']
			});
		}

		// ── 5. Pertanyaan → kumpulkan data yang relevan saja ──
		const basaBasi = !lanjutan && (sapaan(pesan) || sapaan(pesanN));
		let topik = basaBasi ? [] : deteksiTopik(pesanN);
		// "gimana cara naikin omzet" = minta nasihat usaha, bukan cara memakai aplikasi
		if (topik.includes('bantuan') && mintaNasihat(pesanN)) topik = [...new Set([...deteksiTopik(pesanN.replace(/\bcara(nya)?\b/g, ' ')).filter((x) => x !== 'bantuan'), 'keuangan', 'produk'])].slice(0, 3);
		let periode = periodeDariTeks(pesanN);
		let susulan = false;
		if (!basaBasi && (!topik.length || !periode.length)) {
			const susulanTopik = topikSusulan(pesanN, riwayat);
			if (!topik.length && susulanTopik.length) {
				topik = susulanTopik;
				susulan = true;
			}
			// "kalau minggu lalu?" sudah punya periode; "kenapa?" mewarisi periode pertanyaan sebelumnya
			if (!periode.length && susulanTopik.length) {
				const userSebelum = [...riwayat].reverse().find((h) => h.role === 'user');
				if (userSebelum && pesan.split(/\s+/).length <= 8) periode = periodeDariTeks(userSebelum.content);
			}
		}
		// "2 es teh manis 1 bubur ayam": barang dan jumlah tanpa kata kerja → tawarkan dicatat sebagai penjualan
		if (unit && !kalimatTanya(pesanN) && !belumTerjadi(pesanN) && !periode.length && jumlahNominal(pesanN) <= 1 && /\d/.test(pesanN)) {
			const daftar = await db.select({ nama: products.nama, hargaJual: products.hargaJual }).from(products).where(and(eq(products.unitId, unit.id), isNull(products.deletedAt))).limit(300);
			const satu = produkDisebut(pesanN, daftar, 1);
			const sisa = satu.length ? pesanN.replace(String(satu[0].nama).toLowerCase(), ' ').replace(/(rp\.?\s*)?\d[\d.,]*\s*(rb|ribu|k|jt|juta)?\b|\b(porsi|cup|gelas|pcs|biji|buah|bungkus|botol|ya|kak|dong|nih|total|jadi)\b|[^a-z ]/g, ' ').trim() : 'x';
			const banyak = barangTerjual(pesanN, daftar);
			if (banyak || sisa === '') {
				return balas({ reply: `Mau dicatat sebagai **penjualan** kak?${dibaca}`, suggestions: [`jual ${pesanN}`, 'Berapa omzet hari ini?'], intent: 'klarifikasi:jual' });
			}
		}

		// "gula 50rb, es batu 20rb": beberapa barang tanpa kata kerja
		if (jumlahNominal(hapusTanggal(pesanN)) > 1 && !kalimatTanya(pesanN) && !belumTerjadi(pesanN) && !perintahIngat(pesan) && pecahTransaksi(`beli ${hapusTanggal(pesanN)}`)) {
			return balas({
				reply: `Mau dicatat kak? Semuanya **pengeluaran** atau **pemasukan**?${dibaca}`,
				suggestions: [`beli ${pesanN}`, `jual ${pesanN}`],
				intent: 'klarifikasi:arah'
			});
		}

		// "gula 30rb", "dikasih tip 10rb": ada uang tetapi arahnya tidak disebut → tanyakan, jangan ditebak
		if (jumlahNominal(hapusTanggal(pesanN)) === 1 && !kalimatTanya(pesanN) && !belumTerjadi(pesanN) && !perintahIngat(pesan) && !periode.length && (!topik.length || pesanN.split(/\s+/).length <= 3)) {
			return balas({
				reply: `Mau dicatat kak? Ini **uang masuk** atau **uang keluar**?${dibaca}`,
				suggestions: [`Catat uang masuk: ${pesanN}`, `Catat uang keluar: ${pesanN}`],
				intent: 'klarifikasi:arah'
			});
		}

		// Nama produk yang disebut ("sisa es teh berapa", "omzet es teh kemarin") → sertakan data produk
		let sebutProduk = false;
		/** @type {string[]} */
		let namaDisebut = [];
		if (!basaBasi && topik[0] !== 'bantuan') {
			const nama = await db
				.select({ nama: products.nama })
				.from(products)
				.where(and(unit ? eq(products.unitId, unit.id) : inArray(products.unitId, semuaUnit.map((u) => u.id)), isNull(products.deletedAt)))
				.limit(300);
			namaDisebut = produkDisebut(pesanN, nama, 5).map((p) => String(p.nama));
			sebutProduk = namaDisebut.length > 0;
			if (sebutProduk && !topik.includes('produk')) topik = ['produk', ...topik].slice(0, 3);
		}
		const hanyaBantuan = topik.length === 1 && topik[0] === 'bantuan';

		// Pesan tidak dikenali sama sekali (mis. "asdf qwer") → tanya balik dengan pilihan, tanpa memanggil model
		if (!basaBasi && !susulan && !topik.length && !sebutProduk && !periode.length && tidakDikenali(pesanN)) {
			const bantuan = jawabBantuan(pesanN, true);
			if (bantuan) return balas({ ...bantuan, reply: bantuan.reply + dibaca });
			const pilihan = tebakMaksud(pesanN);
			return balas({
				reply: `Maaf kak, saya belum yakin maksud *"${pesan.slice(0, 60)}"* 🙏\n\nMungkin salah satu ini?\n${pilihan.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n\nKetuk pilihannya, atau ketik ulang dengan kata lain ya.`,
				suggestions: pilihan,
				intent: 'klarifikasi:maksud'
			});
		}
		// Sapaan → balasan siap pakai, 0 token
		if (basaBasi) return balas(balasSapaan(pesanRapi, { jam: kal.jam, unit: unit?.nama_unit ?? null }));

		// ── 6. Jawaban instan dari basis data (0 token) untuk pertanyaan fakta sederhana ──
		if (!susulan) {
			const instan = await jawabInstan({ pesan: pesanN, unit, unitIds: semuaUnit.map((u) => u.id), topik, periode });
			if (instan) {
				log.ai.info({ jenis: instan.intent, prompt: 0, completion: 0, total: 0 }, '[Chat] Jawaban instan tanpa model');
				return balas({ reply: saringTautan(instan.reply, unit?.slug ?? null) + dibaca, suggestions: instan.suggestions, chartData: instan.chartData ?? null, transactionPreviews: null, intent: instan.intent });
			}
			// Cara memakai aplikasi → Pusat Bantuan; hitungan dan data modul → langsung dari basis data
			const caraPakai = hanyaBantuan || /^(?:kamu|ai|asisten|bot)?\s*bisa\s+(?:apa|ngapain|bantu)\b/.test(pesanN) || (!periode.length && /^(?:kenapa|mengapa|bagaimana|gimana|cara|apa\s+(?:itu|bedanya|arti)|apakah|bisa(?:kah)?|di\s*mana)\b/.test(pesanN));
			const siap = (caraPakai && !mintaNasihat(pesanN) && jawabBantuan(pesanN, hanyaBantuan || /^(?:apakah\s+)?bisa(?:kah)?\b/.test(pesanN))) || (!hanyaBantuan && ((await jawabBanding({ pesan: pesanN, unit, periode })) || (await jawabHitungan({ pesan: pesanN, unit, unitIds: semuaUnit.map((u) => u.id), userId, topik, periode })) || (await jawabModul({ pesan: pesanN, unit, unitIds: semuaUnit.map((u) => u.id), userId, topik, periode }))));
			if (siap) return balas({ reply: saringTautan(siap.reply, unit?.slug ?? null) + dibaca, suggestions: siap.suggestions, transactionPreviews: null, intent: siap.intent });
		}

		const [{ data, saran, grafik: grafikData }, memori] = await Promise.all([
			hanyaBantuan
				? Promise.resolve({ data: '', saran: [], grafik: null })
				: kumpulkanData({ unit, unitIds: semuaUnit.map((u) => u.id), userId, pesan: susulan && !sebutProduk ? `${normalisasi(riwayat.filter((h) => h.role === 'user').slice(-1)[0]?.content || '').teks} ${pesanN}` : pesanN, topik, periode }),
			getAiMemories(unitId, userId)
		]);

		// Pertanyaan "kenapa / saran / strategi": sertakan temuan mesin analisis statistik (sudah dihitung,
		// cache per sidik data) supaya jawaban AI berdasar penyebab nyata — tambahan token kecil (±150)
		let temuan = '';
		if (unit && !hanyaBantuan && butuhKeputusan(susulan ? `${riwayat.filter((h) => h.role === 'user').slice(-1)[0]?.content || ''} ${pesanN}` : pesanN)) {
			try {
				const a = await analisisUnit(unit);
				temuan = pilihTemuan(/** @type {any[]} */ (a.wawasan), pesanN, namaDisebut).map((w) => `\n- ${w.judul}: ${w.isi}${w.aksi ? ` Saran: ${w.aksi}` : ''}`).join('');
				if (temuan) temuan = `\nTEMUAN ANALISIS (sudah dihitung):${temuan}`;
			} catch {
				/* pelengkap */
			}
		}

		// Panduan yang mirip dari Pusat Bantuan, supaya model tidak mengarang nama menu
		const panduan = hanyaBantuan ? `\nPANDUAN:\n${cariBantuan(pesanN, 3).map((f) => `- ${f.q} ${f.a.replace(/\s*\n+\s*/g, ' ').slice(0, 320)}`).join('\n') || '- Tidak ada panduan yang cocok; arahkan ke halaman Pusat Bantuan (/help).'}` : '';
		const sistem = promptSistem({
			waktu: `${namaHari(kal.hariKe)}, ${kal.hariIni} ${kal.jam}`,
			unit: unit ? `${unit.nama_unit}${unit.kategori ? ` (${unit.kategori})` : ''}` : `belum dipilih — data gabungan ${semuaUnit.length} unit: ${semuaUnit.map((u) => u.nama_unit).join(', ')}`,
			// satu sumber proyeksi: bila temuan mesin disertakan, buang proyeksi linier sederhana
			data: (temuan ? data.replace(/\n- Proyeksi akhir bulan \(laju[^\n]*/, '') : data) + temuan + panduan,
			memori: teksMemori(memori)
		});

		const permintaan = {
			// Panduan cukup model kecil (batas token per menit dihitung per model → beban terbagi)
			model: hanyaBantuan ? 'llama-3.1-8b-instant' : 'llama-3.3-70b-versatile',
			messages: [{ role: 'system', content: sistem }, ...riwayat.slice(susulan ? -4 : -2), { role: 'user', content: kataDikoreksi.length || lanjutan ? `${pesan}\n(kemungkinan maksud: ${pesanN})` : pesan }],
			temperature: 0.3,
			max_tokens: 450
		};
		// Pertanyaan yang sama dengan data yang sama (prompt identik) → pakai jawaban sebelumnya, tanpa token.
		// Waktu dalam prompt dibulatkan ke jam supaya kunci tidak berubah tiap menit.
		const kunci = kunciCache({ ...permintaan, messages: permintaan.messages.map((x, i) => (i === 0 ? { ...x, content: x.content.replace(/(WAKTU: [^\n]*? \d{2}):\d{2}/, '$1') } : x)), unitId, userId });
		let isiJawaban = await ambilCache(kunci);
		if (isiJawaban) {
			log.ai.info({ jenis: 'cache', prompt: 0, completion: 0, total: 0 }, '[Chat] Jawaban dari cache');
		} else {
			const tolak = await cekKuota();
			if (tolak) return tolak;
			const res = await panggilDanCatat(hanyaBantuan ? 'bantuan' : 'analitis')(permintaan);
			isiJawaban = String(res?.choices?.[0]?.message?.content || '').trim();
			if (isiJawaban) await simpanCache(kunci, isiJawaban, 3600);
		}

		let reply = isiJawaban || 'Maaf kak, AI sedang sibuk. Coba lagi sebentar ya! 😊';

		// Grafik opsional dari model
		/** @type {any} */
		let chartData = null;
		const grafik = reply.match(/```chart\s*(\{[\s\S]*?\})\s*```/);
		if (grafik) {
			try {
				chartData = JSON.parse(grafik[1]);
			} catch {
				/* abaikan */
			}
			reply = reply.replace(/```chart[\s\S]*?```/, '').trim();
		}
		// Blok transaksi tidak boleh muncul dari jawaban analitis (pencatatan lewat jalur perintah di atas)
		reply = reply.replace(/```transaction[\s\S]*?```/g, '').trim();
		// Model ragu → baris "PILIHAN: a | b" menjadi tombol pilihan
		const { teks: tanpaPilihan, pilihan } = ambilPilihan(reply);
		reply = saringTautan(tanpaPilihan, unit?.slug ?? null);
		// Tautan halaman ditambahkan server: selalu benar dan tidak memakan token
		if (isiJawaban && unit && !pilihan.length && !/\]\(\//.test(reply)) reply += `\n\n${hanyaBantuan ? '[Pusat Bantuan](/help)' : halamanRelevan(unit.slug, topik).slice(0, 2).map((h) => `[${h.label}](${h.path})`).join(' · ')}`;

		return balas({
			reply,
			suggestions: pilihan.length ? pilihan : saran.length ? saran : saranBawaan(topik),
			// Grafik dibuat server dari data (tren, rincian) bila model tidak membuatnya — tanpa token
			chartData: chartData || grafikData || null,
			transactionPreviews: null,
			intent: topik.join(',') || 'umum'
		});
	} catch (err) {
		log.ai.error({ err }, '[Chat API]');
		if (err instanceof GroqError) {
			return balas({ reply: `${pesanGalatAI(err)} 🙏`, suggestions: [], aiError: true, retryAfter: err.retryAfter || 60 });
		}
		return balas({ reply: 'Terjadi kesalahan server. Silakan coba lagi ya kak.' }, { status: 500 });
	}
}
