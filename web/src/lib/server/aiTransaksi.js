/**
 * Pengurai transaksi dari kalimat bebas ("jual 2 es teh lemon", "bayar listrik 120rb via transfer").
 * Dipakai bersama oleh form entri web (?/prosesAI) dan aplikasi mobile (POST /api/app/ai-entry),
 * supaya keduanya memberi hasil yang sama.
 *
 * Perbaikan dari hasil uji:
 *  - A-1: keluaran model kosong / JSON tidak valid dulu membuat HTTP 500 → kini dibaca toleran, dan bila
 *         tetap gagal dipakai penguraian berbasis aturan.
 *  - A-2: pembayaran nonkas (QRIS, transfer, ojek daring) dulu dicatat ke kas kasir → akun kas dipilih
 *         dengan aturan tetap dari kata kunci metode bayar, dan deskripsi akun ikut dikirim ke model.
 *  - A-4: saat penyedia AI menolak (batas token per menit) model cadangan dicoba; bila semua gagal,
 *         penguraian berbasis aturan tetap mengisi formulir (sumber: 'aturan').
 */
import { and, asc, eq, isNull } from 'drizzle-orm';
import { products, chartOfAccounts } from '$lib/server/schema';
import { groqChatCompletion, bacaJsonAI } from '$lib/server/groq';
import { log } from '$lib/server/logger';
import { arahDariTeks } from '$lib/server/chatKonteks';
import { akunPengeluaran, kunciBarang, rapikanCatatan } from '$lib/server/akunBiaya';
import { ambilCache, kunciCache, simpanCache } from '$lib/server/aiCache';

const TIPE_MASUK = new Set(['PENDAPATAN', 'PENDAPATAN_LAINNYA']);
const TIPE_KELUAR = new Set(['BEBAN_OPERASIONAL', 'BEBAN_LAINNYA', 'HPP', 'ASET_TETAP']);

const KATA_KELUAR = /\b(beli|bayar|bayarin|belanja|keluar|borong|restock|kulakan|biaya|ongkir|ongkos|sewa|listrik|air|internet|pulsa|gaji|upah|honor|bonus|thr|kasbon|iuran|pajak|denda|cicil|cicilan|angsuran|servis|perbaikan|pengeluaran|beban)\b/i;
const KATA_MASUK = /\b(jual|jualan|terjual|laku|dapat|dapet|terima|diterima|masuk|pemasukan|pendapatan|penjualan|omzet|omset|order|pesanan|setoran|pelunasan|dp\s+dari|bayaran|fee|komisi)\b/i;

/**
 * Metode bayar dari kata kunci kalimat.
 * @param {string} teks
 * @returns {'MERCHANT' | 'QRIS' | 'BANK' | 'TUNAI' | null}
 */
export function metodeDariTeks(teks) {
	const t = String(teks || '').toLowerCase();
	if (/\b(go-?food|grab-?food|shopee-?food|gojek|grab|ojol|ojek\s*(online|daring)|maxim|marketplace|tokopedia|shopee|tiktok\s*shop)\b/.test(t)) return 'MERCHANT';
	if (/\b(qris|scan|ovo|gopay|go-?pay|(?<!(?:pengembalian|refund|balikin|kembalikan)\s)dana|shopee-?pay|linkaja|e-?wallet|dompet\s*digital|edc)\b/.test(t)) return 'QRIS';
	if (/\b(transfer|tf|trf|(?<!(?:cicilan|angsuran|pinjaman|bunga|admin|biaya)\s)bank|bca|bri|bni|mandiri|bsi|cimb|rekening|debit|kartu|m-?banking)\b/.test(t)) return 'BANK';
	if (/\b(tunai|cash|kes|kontan|uang\s*pas|laci)\b/.test(t)) return 'TUNAI';
	return null;
}

/**
 * Pilih akun kas/bank sesuai metode bayar.
 * @param {{ id: number, namaAkun: string, tipeAkun: string, deskripsi?: string | null }[]} coa
 * @param {'MERCHANT' | 'QRIS' | 'BANK' | 'TUNAI' | null} metode
 * @returns {number | null}
 */
export function pilihAkunKas(coa, metode) {
	const lancar = coa.filter((a) => a.tipeAkun === 'ASET_LANCAR' && !/persediaan|stok/i.test(a.namaAkun));
	const teks = (/** @type {{ namaAkun: string, deskripsi?: string | null }} */ a) => `${a.namaAkun} ${a.deskripsi || ''}`;
	const cari = (/** @type {RegExp} */ pola) => lancar.find((a) => pola.test(teks(a)))?.id ?? null;
	const bank = () => cari(/\bbank\b|bca|bri|bni|mandiri|transfer|rekening/i);
	const kas = () => lancar.find((a) => /\bkas\b/i.test(a.namaAkun) && !/piutang|bank/i.test(a.namaAkun))?.id ?? cari(/\bkas\b|tunai|cash/i);

	if (metode === 'MERCHANT') return cari(/merchant|ojol|gojek|grab|marketplace|shopee|tokopedia/i) ?? cari(/e-?wallet|edc|qris/i) ?? bank() ?? kas();
	if (metode === 'QRIS') return cari(/qris|e-?wallet|edc/i) ?? bank() ?? kas();
	if (metode === 'BANK') return bank() ?? kas();
	return kas() ?? bank() ?? lancar.find((a) => !/piutang/i.test(a.namaAkun))?.id ?? null;
}

/**
 * Nominal rupiah dari kalimat: "15k", "120rb", "1,5jt", "Rp 25.000", "250000".
 * Mengambil angka terbesar (nilai transaksi biasanya angka terbesar dalam kalimat).
 * @param {string} teks
 * @returns {number}
 */
export function nominalDariTeks(teks) {
	let terbesar = 0;
	const pola = /(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta|miliar)?\b/gi;
	for (const m of String(teks || '').matchAll(pola)) {
		const mentah = m[1];
		const satuan = (m[2] || '').toLowerCase();
		let n;
		if (satuan) {
			n = parseFloat(mentah.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
			if (satuan === 'rb' || satuan === 'ribu' || satuan === 'k') n *= 1_000;
			else if (satuan === 'jt' || satuan === 'juta') n *= 1_000_000;
			else n *= 1_000_000_000;
		} else {
			n = Number(mentah.replace(/[.,](?=\d{3}\b)/g, ''));
			// angka kecil tanpa satuan biasanya jumlah barang, bukan uang
			if (n < 500) continue;
		}
		if (Number.isFinite(n) && n > terbesar && n <= 100_000_000_000) terbesar = Math.round(n);
	}
	return terbesar;
}

const ANGKA_UANG = '(?:rp\\.?\\s*)?(\\d+(?:[.,]\\d+)*)\\s*(rb|ribu|k|jt|juta)?';

/**
 * Harga per barang bila disebut tegas: "@5000", "5rb an", "masing-masing 5rb", "harga 5rb per porsi"; 0 bila tidak.
 * @param {string} teks
 */
export function hargaSatuanDariTeks(teks) {
	const t = String(teks || '').toLowerCase();
	const pola = [
		new RegExp(`@\\s*(${ANGKA_UANG})\\b`),
		new RegExp(`\\b(?:masing-?masing|per\\s*(?:porsi|cup|gelas|pcs|buah|bungkus|botol|biji)|satunya|sebiji|seporsi)\\s+(?:harga\\s+)?(${ANGKA_UANG})\\b`),
		new RegExp(`(${ANGKA_UANG})\\s*(?:-?\\s*an\\b|(?:\\/|per|se)\\s*(?:porsi|cup|gelas|pcs|buah|bungkus|botol|biji)\\b|satuan\\b)`)
	];
	for (const p of pola) {
		const m = p.exec(t);
		if (m) return nominalDariTeks(m[1]);
	}
	return 0;
}

/**
 * Total dari jumlah × harga yang tertulis: "5 x 4500", "gula 2kg 15rb/kg", "2 dus aqua 40rb per dus"; 0 bila tidak ada.
 * @param {string} teks
 */
export function totalKaliDariTeks(teks) {
	const t = String(teks || '').toLowerCase();
	const kali = new RegExp(`\\b(\\d{1,4})\\s*(?:x|×|kali)\\s*(${ANGKA_UANG})\\b`).exec(t);
	if (kali && nominalDariTeks(kali[2]) > 0) return Number(kali[1]) * nominalDariTeks(kali[2]);
	const per = new RegExp(`\\b(\\d+(?:[.,]\\d+)?)\\s*([a-z]{2,10})\\b.*?(${ANGKA_UANG})\\s*(?:\\/|per|se)\\s*\\2\\b`).exec(t);
	const at = new RegExp(`\\b(\\d+(?:[.,]\\d+)?)\\s*(?:kg|kilo|liter|dus|pak|pack|karung|sak|galon|tabung|lusin|ikat|kotak|bal)\\b[^\\d@]*@\\s*(${ANGKA_UANG})`).exec(t);
	if (at) return Math.round(Number(at[1].replace(',', '.')) * nominalDariTeks(at[2]));
	return per ? Math.round(Number(per[1].replace(',', '.')) * nominalDariTeks(per[3])) : 0;
}

/**
 * Beberapa produk dalam satu kalimat jual: "laku 3 es teh manis 2 bubur ayam" → jumlah per produk.
 * null bila kurang dari dua produk bernama lengkap atau ada yang jumlahnya tidak jelas.
 * @template {{ nama: string | null, hargaJual: any }} T
 * @param {string} teks
 * @param {T[]} daftar
 * @returns {{ produk: T, qty: number }[] | null}
 */
export function barangTerjual(teks, daftar) {
	const rapi = (/** @type {any} */ x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
	let t = ` ${rapi(teks)} `;
	/** @type {{ produk: T, pos: number, panjang: number }[]} */
	const ketemu = [];
	for (const p of [...daftar].sort((a, b) => rapi(b.nama).length - rapi(a.nama).length)) {
		const n = rapi(p.nama);
		const pos = n.length >= 3 ? t.indexOf(` ${n} `) : -1;
		if (pos < 0) continue;
		ketemu.push({ produk: p, pos, panjang: n.length + 2 });
		t = t.slice(0, pos + 1) + '#'.repeat(n.length) + t.slice(pos + 1 + n.length);
	}
	// "es teh manis 3 sama jumbo 2": kata yang hanya dimiliki satu produk, dan menempel pada angka jumlah
	if (ketemu.length) {
		/** @type {Map<string, any[]>} */
		const pemilik = new Map();
		for (const p of daftar) for (const k of new Set(rapi(p.nama).split(' '))) pemilik.set(k, [...(pemilik.get(k) || []), p]);
		for (const [k, milik] of pemilik) {
			if (k.length < 4 || milik.length !== 1 || ketemu.some((x) => x.produk === milik[0])) continue;
			const m = new RegExp(`(?<=\\s)${k}(?=\\s)`).exec(t);
			if (!m || !(/\b\d{1,3}\s$/.test(t.slice(0, m.index)) || /^\s\d{1,3}\b(?!\s*(?:rb|ribu|k|jt|juta)\b)/.test(t.slice(m.index + k.length)))) continue;
			ketemu.push({ produk: milik[0], pos: m.index - 1, panjang: k.length + 2 });
			t = t.slice(0, m.index) + '#'.repeat(k.length) + t.slice(m.index + k.length);
		}
	}
	if (ketemu.length < 2) return null;
	ketemu.sort((a, b) => a.pos - b.pos);
	const SATUAN = '(?:x|cup|gelas|porsi|pcs|buah|bungkus|botol|biji|mangkok|mangkuk)?';
	const depan = ketemu.map((k) => new RegExp(`\\b(\\d{1,3})\\s*${SATUAN}\\s*$`).exec(t.slice(0, k.pos + 1)));
	const belakang = ketemu.map((k) => new RegExp(`^\\s*(\\d{1,3})\\b\\s*${SATUAN}(?!\\s*(?:rb|ribu|k|jt|juta)\\b)`).exec(t.slice(k.pos + k.panjang - 1)));
	const pakai = depan.every(Boolean) ? depan : belakang.every(Boolean) ? belakang : null;
	if (!pakai) {
		// "es teh sama teh tarik masing-masing 5"
		const tiap = /\bmasing\s*masing\s+(\d{1,3})\b(?!\s*(?:rb|ribu|k|jt|juta)\b)/.exec(t);
		return tiap ? ketemu.map((k) => ({ produk: k.produk, qty: Number(tiap[1]) })) : null;
	}
	return ketemu.map((k, i) => ({ produk: k.produk, qty: Number(/** @type {RegExpExecArray} */ (pakai[i])[1]) }));
}

/** @param {string} teks */
function qtyDariTeks(teks) {
	// Angka barang setelah nama ("es teh 5"): uang dan ukuran (16oz, 2kg) dibuang dulu
	const sisa = String(teks || '').replace(/(@\s*)?(rp\.?\s*)?\d+(?:[.,]\d+)*\s*(rb|ribu|k|jt|juta)\b|rp\.?\s*\d[\d.,]*|\b\d+(?:[.,]\d+)?\s*%|\b\d{1,3}(\.\d{3})+\b|\b\d{4,}\b|\b\d+\s*(oz|ml|gr?|gram|liter|l)\b/gi, ' ');
	const akhir = /\b(\d{1,3})\b/.exec(sisa);
	if (akhir) return Math.max(1, Number(akhir[1]));
	const m = /\b(\d{1,4})\s*(x|pcs|buah|porsi|gelas|cup|botol|bungkus|pack|kg|item|biji)?\s+[a-z]/i.exec(sisa);
	const n = m ? Number(m[1]) : 1;
	return n >= 1 && n <= 9999 ? n : 1;
}

/**
 * Kategori dari kata kunci (cadangan bila model gagal).
 * @param {string} teks
 * @returns {'Masuk' | 'Keluar'}
 */
export function kategoriDariTeks(teks) {
	const t = String(teks || '');
	const tegas = arahDariTeks(t);
	if (tegas) return tegas;
	const keluar = KATA_KELUAR.test(t);
	const masuk = KATA_MASUK.test(t);
	if (masuk && !keluar) return 'Masuk';
	if (keluar && !masuk) return 'Keluar';
	// "bayar" dari pelanggan = masuk; selain itu pengeluaran lebih aman diminta dicek
	if (/\b(pelanggan|customer|pembeli|klien)\b.*\bbayar|\bbayar\b.*\b(dari)\b/i.test(t)) return 'Masuk';
	return keluar ? 'Keluar' : 'Masuk';
}

/**
 * Produk yang namanya disebut di kalimat (nama terpanjang yang cocok menang).
 * @param {{ id: string, nama: string }[]} daftar
 * @param {string} teks
 */
function produkDariTeks(daftar, teks) {
	const t = ` ${String(teks || '').toLowerCase().replace(/\s+/g, ' ')} `;
	let pilih = null;
	for (const p of daftar) {
		const nama = String(p.nama || '').toLowerCase().trim();
		if (nama.length >= 3 && t.includes(nama) && (!pilih || nama.length > pilih.nama.length)) pilih = p;
	}
	return pilih;
}

/**
 * Akun lawan default sesuai kategori.
 * @param {{ id: number, namaAkun: string, tipeAkun: string }[]} coa
 * @param {'Masuk' | 'Keluar'} kategori
 * @param {string} teks
 */
export function akunLawanDefault(coa, kategori, teks) {
	if (kategori === 'Masuk') {
		const pend = coa.filter((a) => a.tipeAkun === 'PENDAPATAN');
		return (pend.find((a) => /penjualan/i.test(a.namaAkun)) || pend[0] || coa.find((a) => a.tipeAkun === 'PENDAPATAN_LAINNYA'))?.id ?? null;
	}
	return akunPengeluaran(coa, teks).id;
}

/**
 * Barang yang tidak dikenali aturan ("beli kompor", "iuran rt") → model memilih SATU nomor akun dari daftar nama akun.
 * Jawabannya diingat 60 hari per unit dan barang, jadi barang yang sama tidak ditanyakan lagi.
 * @param {number} unitId @param {{ id: number, namaAkun: string, tipeAkun: string }[]} coa @param {string} teks
 * @param {typeof groqChatCompletion} panggilAI @param {(() => Promise<boolean>) | undefined} izinAI
 * @returns {Promise<number | null>}
 */
async function pilihAkunAI(unitId, coa, teks, panggilAI, izinAI) {
	const calon = coa.filter((c) => TIPE_KELUAR.has(c.tipeAkun)).slice(0, 40);
	const barang = kunciBarang(teks);
	if (calon.length < 2 || !barang) return null;
	const kunci = kunciCache({ jenis: 'akun-barang', unitId, barang, calon: calon.map((c) => `${c.id}${c.namaAkun}`) });
	const simpanan = await ambilCache(kunci);
	if (simpanan === '0') return null;
	const ingat = Number(simpanan);
	if (ingat && calon.some((c) => Number(c.id) === ingat)) return ingat;
	if (izinAI && !(await izinAI())) return null;
	try {
		const hasil = await panggilAI({
			model: 'openai/gpt-oss-20b',
			messages: [
				{ role: 'system', content: `Pilih akun paling cocok untuk pengeluaran usaha. Balas HANYA JSON {"no":1}; {"no":0} bila tidak ada yang cocok.\n${calon.map((c, i) => `${i + 1} ${c.namaAkun}`).join('\n')}` },
				{ role: 'user', content: rapikanCatatan(teks).slice(0, 80) }
			],
			temperature: 0,
			max_tokens: 60,
			response_format: { type: 'json_object' }
		});
		const no = Number(bacaJsonAI(hasil?.choices?.[0]?.message?.content)?.no);
		const pilih = calon[no - 1];
		if (no === 0) await simpanCache(kunci, '0', 60 * 86_400);
		if (!pilih) return null;
		await simpanCache(kunci, String(pilih.id), 60 * 86_400);
		return Number(pilih.id);
	} catch (err) {
		log.ai.warn({ err: err instanceof Error ? err.message : String(err) }, '[AI Transaksi] pilih akun gagal, pakai cadangan');
		return null;
	}
}

/**
 * Urai satu kalimat. Arah, nominal, jumlah, produk, dan akun yang sudah jelas dari kalimat dan data usaha dihitung
 * dengan aturan (0 token). Model hanya dipanggil untuk yang benar-benar perlu diputuskan: arah uang yang tidak
 * tertulis, atau akun untuk barang yang tidak dikenali.
 * @param {any} db
 * @param {number} unitId
 * @param {string} teksInput
 * @param {{ panggilAI?: typeof groqChatCompletion, tanpaAI?: boolean, arah?: 'Masuk' | 'Keluar', izinAI?: () => Promise<boolean> }} [opsi]  tanpaAI = aturan saja; arah = arah yang sudah pasti; izinAI = cek kuota tepat sebelum model dipanggil
 * @returns {Promise<{ product_id: string | null, qty: number, kategori: 'Masuk' | 'Keluar', coa_id: number | null,
 *   kas_coa_id: number | null, nominal: number, catatan: string, metode: string, sumber: 'ai' | 'aturan', pasti: boolean }>}  pasti = tidak ada yang ditebak; tidak perlu dicek ulang karena AI
 */
export async function uraikanTransaksi(db, unitId, teksInput, opsi = {}) {
	const panggilAI = opsi.panggilAI || groqChatCompletion;
	const teks = String(teksInput || '').trim().slice(0, 500);

	const [produkList, coaList] = await Promise.all([
		db
			.select({ id: products.id, nama: products.nama, hargaJual: products.hargaJual, hargaBeli: products.hargaBeli })
			.from(products)
			.where(and(eq(products.unitId, unitId), isNull(products.deletedAt)))
			.orderBy(asc(products.nama))
			.limit(150),
		db
			.select({ id: chartOfAccounts.id, kodeAkun: chartOfAccounts.kodeAkun, namaAkun: chartOfAccounts.namaAkun, tipeAkun: chartOfAccounts.tipeAkun, deskripsi: chartOfAccounts.deskripsi })
			.from(chartOfAccounts)
			.where(and(eq(chartOfAccounts.unitId, unitId), eq(chartOfAccounts.isActive, 1)))
			.orderBy(asc(chartOfAccounts.kodeAkun))
	]);

	const coaById = new Map(coaList.map((/** @type {any} */ c) => [Number(c.id), c]));
	const metode = metodeDariTeks(teks);

	/** @type {any} */
	let ai = null;
	const arahTertulis = opsi.arah ?? arahDariTeks(teks);
	const adaNominal = nominalDariTeks(teks) > 0;
	// Tanpa angka uang dan tanpa produk, nominal tidak boleh dikarang → model tidak akan mengubah hasilnya
	const perluArah = !arahTertulis && (adaNominal || !!produkDariTeks(produkList, teks));
	if (!opsi.tanpaAI && perluArah && (!opsi.izinAI || (await opsi.izinAI())))
		try {
		// Hanya produk yang ada katanya di kalimat, tanpa harga (nominal dihitung server)
		const kataKalimat = new Set(teks.toLowerCase().split(/[^a-z0-9]+/).filter((k) => k.length >= 3));
		const produkStr = produkList
			.filter((/** @type {any} */ p) => String(p.nama).toLowerCase().split(/[^a-z0-9]+/).some((k) => kataKalimat.has(k)))
			.slice(0, 12)
			.map((/** @type {any} */ p) => `- id=${p.id} | ${p.nama}`)
			.join('\n');
		const coaStr = coaList
			.filter((/** @type {any} */ c) => TIPE_MASUK.has(c.tipeAkun) || TIPE_KELUAR.has(c.tipeAkun))
			.map((/** @type {any} */ c) => `- id=${c.id} | ${c.namaAkun} | ${c.tipeAkun}`)
			.join('\n');
		const sistem = `Kamu mengurai SATU kalimat transaksi UMKM Indonesia menjadi JSON.

PRODUK UNIT:
${produkStr || '(belum ada produk)'}

AKUN PENDAPATAN & BEBAN:
${coaStr || '(belum ada akun)'}

ATURAN:
- kategori "Masuk" untuk penjualan/pendapatan/uang diterima; "Keluar" untuk pembelian/biaya/uang dibayarkan.
- product_id: id produk dari daftar HANYA jika kalimat menjual produk itu; selain itu null.
- qty: jumlah barang (bilangan bulat, default 1).
- coa_id: id akun dari daftar yang paling sesuai (Masuk → PENDAPATAN/PENDAPATAN_LAINNYA; Keluar → BEBAN/HPP/ASET_TETAP). null bila tidak ada yang cocok.
- nominal: total rupiah sebagai angka (15k = 15000, 120rb = 120000, 1,5jt = 1500000). 0 bila tidak disebut.
- catatan: keterangan singkat Bahasa Indonesia, maksimal 60 karakter.
Balas HANYA JSON: {"kategori":"Masuk","product_id":null,"qty":1,"coa_id":null,"nominal":0,"catatan":""}`;

		const hasil = await panggilAI({
			model: 'openai/gpt-oss-20b',
			messages: [
				{ role: 'system', content: sistem },
				{ role: 'user', content: teks }
			],
			temperature: 0,
			max_tokens: 300,
			response_format: { type: 'json_object' }
		});
		ai = bacaJsonAI(hasil?.choices?.[0]?.message?.content);
		if (!ai || typeof ai !== 'object' || Array.isArray(ai)) {
			log.ai.warn({ isi: String(hasil?.choices?.[0]?.message?.content || '').slice(0, 200) }, '[AI Transaksi] keluaran model tidak bisa dibaca, pakai aturan');
			ai = null;
		}
	} catch (err) {
		log.ai.warn({ err: err instanceof Error ? err.message : String(err) }, '[AI Transaksi] AI gagal, pakai aturan');
		ai = null;
	}

	// ── Gabungkan keluaran model dengan aturan; semua id divalidasi terhadap data unit ──
	/** @type {'Masuk' | 'Keluar'} */
	let kategori = opsi.arah ?? arahDariTeks(teks) ?? (ai && /^keluar$/i.test(String(ai.kategori || '').trim())
		? 'Keluar'
		: ai && /^masuk$/i.test(String(ai.kategori || '').trim())
			? 'Masuk'
			: kategoriDariTeks(teks));

	// Yang tertulis di kalimat menang atas keluaran model. Nama produk dibuang dulu sebelum menghitung supaya
	// "gula pasir 1kg" tidak terbaca sebagai jumlah.
	const produkTertulis = produkDariTeks(produkList, teks);
	const teksHitung = produkTertulis ? teks.toLowerCase().replace(String(produkTertulis.nama).toLowerCase().trim(), ' ; ') : teks;
	const adaJumlah = /\d/.test(teksHitung.replace(/(rp\.?\s*)?\d[\d.,]*\s*(rb|ribu|k|jt|juta)\b|rp\.?\s*\d[\d.,]*|\b\d{1,3}(\.\d{3})+\b|\b\d{4,}\b/gi, ' '));
	let qty = adaJumlah ? qtyDariTeks(teksHitung) : 1;
	if (!(qty >= 1 && qty <= 9999)) qty = 1;

	/** @type {any} */
	let produk = null;
	if (produkTertulis) produk = produkTertulis;
	else if (ai?.product_id != null && ai.product_id !== '') {
		produk = produkList.find((/** @type {any} */ p) => String(p.id) === String(ai.product_id)) || null;
		// Tebakan model diterima hanya bila ada kata dari nama produk itu di kalimat
		if (produk && !String(produk.nama).toLowerCase().split(/[^a-z0-9]+/).some((k) => k.length >= 3 && new RegExp(`\\b${k}\\b`, 'i').test(teks))) produk = null;
	}
	// Produk hanya dipakai untuk penjualan (catatTransaksi mengurangi stok pada transaksi MASUK)
	if (produk && kategori === 'Keluar') produk = null;

	let coaId = Number(ai?.coa_id);
	let akunPasti = true;
	const akun = coaById.get(coaId);
	const tipeCocok = kategori === 'Masuk' ? TIPE_MASUK : TIPE_KELUAR;
	if (!akun || !tipeCocok.has(akun.tipeAkun)) {
		if (kategori === 'Keluar') {
			const a = akunPengeluaran(coaList, teks);
			const dariAI = !a.pasti && !a.kenal && !opsi.tanpaAI && adaNominal ? await pilihAkunAI(unitId, coaList, teks, panggilAI, opsi.izinAI) : null;
			coaId = /** @type {number} */ (dariAI ?? a.id);
			akunPasti = a.pasti || dariAI != null;
		} else coaId = /** @type {number} */ (akunLawanDefault(coaList, kategori, teks));
	}

	// Tanpa angka uang di kalimat, nominal tidak boleh dikarang model (0 = ditanyakan ke pengguna)
	let nominal = 0;
	// Nominal yang tertulis di kalimat lebih pasti daripada hitungan model
	const tertulis = nominalDariTeks(teks);
	if (tertulis > 0) {
		const satuan = hargaSatuanDariTeks(teksHitung);
		const kali = totalKaliDariTeks(teksHitung);
		// "5 es teh 5.000" padahal harga satuannya memang 5.000 → yang disebut harga per gelas
		const hargaProduk = produk && Number(produk.hargaJual) === tertulis;
		// "3 es teh harga 4500" (harga biasanya 5000) → per gelas
		const katalog = produk ? Number(produk.hargaJual) || 0 : 0;
		const perBarang = katalog > 0 && qty > 1 && /\bharga(nya)?\s+(rp\.?\s*)?\d/i.test(teksHitung) && tertulis <= katalog * 1.5;
		nominal = kali > 0 ? kali : qty > 1 && satuan > 0 ? satuan * qty : qty > 1 && (hargaProduk || perBarang) ? tertulis * qty : tertulis;
		if (katalog > 0) {
			const total = katalog * qty;
			const satuNominal = !kali && !satuan;
			// "10 es teh diskon 5rb": yang tertulis adalah potongannya, bukan totalnya
			if (satuNominal && /\b(diskon|potongan|korting)\s+(rp\.?\s*)?\d/i.test(teksHitung)) nominal = Math.max(0, total - tertulis);
			// "3 es teh dibayar 20rb": uang yang disodorkan pembeli, selebihnya kembalian
			else if (satuNominal && tertulis > total && /\b(dibayar|bayar|uangnya|pakai\s+uang|duitnya)\s+(rp\.?\s*)?\d/i.test(teksHitung)) nominal = total;
		}
	}
	if (produk) {
		// Kalimat tanpa angka rupiah ("jual 2 es teh") → total dari harga jual produk, bukan tebakan model
		if (Number(produk.hargaJual) > 0 && nominalDariTeks(teks) === 0) {
			const persen = /\b(?:diskon|potongan|korting)\s+(\d{1,2}(?:[.,]\d+)?)\s*(?:%|persen)/i.exec(teksHitung);
			nominal = qty * Number(produk.hargaJual) * (persen ? 1 - Number(persen[1].replace(',', '.')) / 100 : 1);
		}
		const pendapatanPenjualan = coaList.find((/** @type {any} */ c) => c.tipeAkun === 'PENDAPATAN' && /penjualan/i.test(c.namaAkun));
		if (pendapatanPenjualan) coaId = pendapatanPenjualan.id;
	}

	let catatan = typeof ai?.catatan === 'string' && ai.catatan.trim() ? ai.catatan.trim() : '';
	if (produk) catatan = `Penjualan ${produk.nama} (${qty}x)`;
	if (!catatan) catatan = rapikanCatatan(teks);

	return {
		product_id: produk ? String(produk.id) : null,
		qty,
		kategori,
		coa_id: coaId || null,
		kas_coa_id: pilihAkunKas(coaList, metode),
		nominal: Math.max(0, Math.round(nominal || 0)),
		catatan: catatan.slice(0, 120),
		metode: metode || 'TUNAI',
		sumber: ai ? 'ai' : 'aturan',
		pasti: !!ai || (!perluArah && akunPasti)
	};
}
