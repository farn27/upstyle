/**
 * Balasan chat yang tidak perlu model sama sekali: sapaan, panduan pemakaian (dari Pusat Bantuan), hitungan
 * sederhana (target, coba harga, harga bahan), dan data modul (karyawan, supplier, voucher, …).
 *
 * Pembagian kerja: server memberi DATA dan HITUNGAN, model hanya dipakai untuk KEPUTUSAN (kenapa, sebaiknya apa).
 */
import { and, asc, desc, eq, gte, inArray, like, lt, sql } from 'drizzle-orm';
import { db } from '$lib/server/drizzle';
import { attendance, budgetItems, chartOfAccounts, employees, journalEntries, journalEntryLines, products, transaksi } from '$lib/server/schema';
import { FAQS } from '$lib/bantuanKonten.js';
import { kalender, geserHari, hariPenuh, periodeSebelumnya } from '$lib/server/chatKonteks';
import { angkaJendela, dataModul, kondisiKaryawan, produkDisebut } from '$lib/server/chatData';
import { daftarProdukLengkap } from '$lib/server/chatRinci';
import { targetBulananOtomatis } from '$lib/financeDashboard';
import { nominalDariTeks } from '$lib/server/aiTransaksi';

const ID = (/** @type {number} */ n) => Math.round(n).toLocaleString('id-ID');
const rp = (/** @type {number} */ n) => `${n < 0 ? '-' : ''}Rp${ID(Math.abs(n))}`;
const CATATAN = '\n\n*⚡ Dihitung langsung dari data, tanpa AI.*';

/** "gaji andi kegedean tidak", "uang saya cukup buat beli kulkas tidak", "usaha saya sehat tidak" = minta dinilai */
const MENIMBANG = /\b(kegedean|kebesaran|kekecilan|kebanyakan|kedikitan|cukup|wajar|layak|perlu|pantas|cocok|tepat|bagus|aman|bijak|worth\s*it|boros|sehat)\b.*\b(tidak|gak|ga|nggak|enggak|kah|ya)\b|\b(apa(kah)?|menurut\w*)\b.*\b(sehat|perlu|layak|wajar|aman|cukup)\b/i;

/** Meminta penilaian atau saran, bukan sekadar data → bagian model. @param {string} teks */
export const butuhKeputusan = (teks) =>
	MENIMBANG.test(teks) ||
	/\b(kenapa|mengapa|knp|penyebab(nya)?|gara-gara|akibat|dampak(nya)?|saran(kan|nya)?|strategi|tips|ide|rekomendasi(kan)?|evaluasi|analis[ai]s?|tingkatkan|naikkan|naikin|meningkatkan|perbaiki|sebaiknya|seharusnya|mending(an)?|harus\s+(apa|gimana|bagaimana)|harus\b.*\b(lakukan|dilakukan|dikerjakan|fokus)|kemahalan|kemurahan|lebih\s+(baik|bagus|untung)|lakukan\s+apa|ngapain|prioritas|layak|cocok|worth|perlu(kah)?|bagus(nya|an)?|menurut\w*|prediksi|ramal\w*|(gimana|bagaimana)\s+(cara(nya)?|biar|supaya|agar)|supaya|biar|agar|bantu|buatkan|bikinkan)\b/i.test(teks);

/** "gimana cara naikin omzet", "cara biar warung rame" = minta nasihat usaha, bukan cara memakai aplikasi. @param {string} teks */
export const mintaNasihat = (teks) =>
	/\b(cara(nya)?|gimana|bagaimana|biar|supaya|agar|bisa)\b.*\b(naik(kan|in)?|menaikkan|tingkatkan|meningkatkan|tambah\s+(ramai|rame|laku|laris|untung)|ramai|rame|laku|laris|untung|hemat|menghemat|irit|berkembang|maju|cuan|menarik|bersaing|mencapai|capai|tembus|promosi|mempromosikan|mengurangi|kurangi|nekan|menekan|bertahan)\b/i.test(teks);

/** @type {[RegExp, RegExp][]} [tema pertanyaan, temuan yang relevan] */
const TEMA = [
	[/\b(stok|stock|restock|habis|kulakan|belanja\s+apa)\b/, /stok|habis|tidak terjual|naik daun|titik impas/i],
	[/\b(pengeluaran|biaya|boros|hemat|irit|mahal|beban|kas)\b/, /pengeluaran|kas\b|impas|modal|tipis|tidak terjual|harga\s+modal/i],
	[/\b(omzet|omset|penjualan|jualan|ramai|rame|sepi|laku|laris|pembeli|promo|iklan|target)\b/, /omzet|ramai|sepi|turun|naik|pembeli|produk|order/i]
];

/**
 * Temuan analisis yang menyangkut pertanyaannya saja; yang lain hanya menambah token dan mengaburkan jawaban.
 * @template {{ judul: string, isi: string }} W
 * @param {W[]} wawasan  sudah urut prioritas
 * @param {string} teks
 * @param {string[]} produk  nama produk yang disebut
 * @returns {W[]}
 */
export function pilihTemuan(wawasan, teks, produk) {
	const isi = (/** @type {W} */ w) => `${w.judul} ${w.isi}`.toLowerCase();
	if (produk.length) return wawasan.filter((w) => produk.some((p) => isi(w).includes(p.toLowerCase()))).slice(0, 3);
	const tema = TEMA.filter(([tanya]) => tanya.test(teks.toLowerCase()));
	const cocok = tema.length ? wawasan.filter((w) => tema.some(([, pola]) => pola.test(isi(w)))) : wawasan;
	return (cocok.length ? cocok : wawasan).slice(0, 5);
}

// ─── Sapaan ─────────────────────────────────────────────────────────────────

/**
 * @param {string} pesan
 * @param {{ jam: string, unit: string | null }} k  jam = "HH:MM" WIB
 */
export function balasSapaan(pesan, k) {
	const t = pesan.toLowerCase();
	const j = Number(k.jam.slice(0, 2));
	const waktu = j < 11 ? 'pagi' : j < 15 ? 'siang' : j < 18 ? 'sore' : 'malam';
	const saran = ['Omzet hari ini', 'Apa saja yang perlu di-restock?', 'Cek kesehatan usaha'];
	if (/terima\s*kasih|makasi|thank|thx/.test(t)) return { reply: 'Sama-sama kak! 🙏 Kalau ada penjualan atau pengeluaran, langsung ketik saja di sini ya.', suggestions: saran, intent: 'sapaan' };
	if (/siapa|robot|bot|manusia|\bai\b/.test(t)) return { reply: 'Saya **Bizgrow AI**, asisten otomatis di aplikasi ini (bukan manusia) 🤖 Saya bisa mencatat transaksi, menghitung dari data usaha kakak, dan memberi saran.', suggestions: ['Apa saja yang bisa dilakukan asisten AI?', 'Omzet hari ini'], intent: 'sapaan' };
	if (/^(ok|sip|siap|mantap|baik|good|nice|wah|wkwk|haha)/.test(t)) return { reply: 'Siap kak 👍 Mau cek atau catat apa lagi?', suggestions: saran, intent: 'sapaan' };
	const salam = /apa\s+kabar|gimana\s+kabar/.test(t) ? 'Baik' : /assalamu/.test(t) ? 'Waalaikumsalam' : `Selamat ${waktu}`;
	return {
		reply: `${salam} kak! 👋 Saya siap bantu${k.unit ? ` **${k.unit}**` : ''}.\n\nKakak bisa langsung:\n- **Mencatat**, misalnya *"beli gula 50rb"* atau *"jual 3 es teh"*\n- **Tanya angka**, misalnya *"omzet minggu ini"* atau *"stok yang mau habis"*\n- **Minta saran**, misalnya *"kenapa omzet turun?"*`,
		suggestions: saran,
		intent: 'sapaan'
	};
}

// ─── Panduan dari Pusat Bantuan ─────────────────────────────────────────────

const ABAI = new Set('bagaimana gimana cara caranya apa apakah saja aja yang di ke dari untuk buat dan atau itu ini saya aku kak dong ya nih sih bisa mau ingin tolong jelaskan dimana mana kenapa mengapa kapan dengan lewat pada adalah ada kalau kalo langkah tutorial panduan letak halaman menu fitur dong gmn dgn supaya agar biar jika tidak pakai memakai pake'.split(' '));
/** Kata yang berbeda tetapi maksudnya sama */
const SAMA = new Map(Object.entries({ gratis: 'paket', bayaran: 'paket', nyatet: 'catat', nyatat: 'catat', catet: 'catat', mengatur: 'ubah', atur: 'ubah', ngatur: 'ubah', utang: 'hutang', faktur: 'tagihan', invoice: 'tagihan',  nambah: 'tambah', bikin: 'buat', masukin: 'catat', input: 'catat', hapusin: 'hapus', ganti: 'ubah', edit: 'ubah', rubah: 'ubah', mengedit: 'ubah', karyawan: 'karyawan', pegawai: 'karyawan', staf: 'karyawan', staff: 'karyawan', hutang: 'utang', kasir: 'kasir', pos: 'kasir', nota: 'struk', barang: 'produk', menu: 'produk', cetak: 'cetak', print: 'cetak', ngeprint: 'cetak', unduh: 'ekspor', download: 'ekspor', export: 'ekspor', excel: 'excel', sandi: 'password', diskon: 'diskon', cabang: 'unit', usaha: 'unit', bisnis: 'unit', toko: 'unit', langganan: 'paket', logout: 'keluar', gajian: 'gaji', kasih: 'beri', ngasih: 'beri', scan: 'pindai', absen: 'absensi', ngutang: 'utang', nyicil: 'cicil', kirimin: 'kirim', wa: 'whatsapp', ig: 'instagram', posting: 'posting', promo: 'voucher' }));
const akar = (/** @type {string} */ k) => {
	const s = SAMA.get(k) ?? k;
	const a = s
		// Huruf pertama yang luluh dikembalikan: menambah → tambah, memakai → pakai, menyusun → susun, mengirim → kirim
		.replace(/^(?:mengirim|pengirim)/, 'kirim')
		.replace(/^(?:mengelola|pengelola)/, 'kelola')
		.replace(/^pengeluar/, 'keluar')
		.replace(/^men(?=[aeiou][a-z]{3})/, 't')
		.replace(/^mem(?=[aeiou][a-z]{3})/, 'p')
		.replace(/^meny(?=[aeiou])/, 's')
		.replace(/^(?:meng|men|mem|me|di|ber|ter|peng|pem|pen)(?=[a-z]{4})/, '')
		.replace(/(?:kan|nya|an|i)$/, (x, i) => (i >= 4 ? '' : x));
	return SAMA.get(a) ?? a;
};
const pecah = (/** @type {string} */ s) => [...new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((k) => k.length >= 2 && !ABAI.has(k)).map(akar))];

/** Panduan modul khusus hanya relevan bila modulnya disebut ("cara ganti harga produk" bukan soal landing page) */
/** @type {Record<string, RegExp>} */
const MODUL_KHUSUS = {
	landing: /\b(landing|halaman|website|web|situs|blok|template|editor|domain|tautan|link|publikasi\w*|animasi)\b/i,
	iklan: /\b(iklan|ads|kampanye|campaign|meta|tiktok|google|facebook|roas|autopilot|studio|promosi)\b/i,
	ecommerce: /\b(toko\s+online|e-?commerce|online|midtrans|checkout|ongkir|kurir|pengiriman|shopee|tokopedia|lazada|marketplace|pembeli)\b/i,
	analisis: /\b(analisis|analisa|wawasan|prediksi|skor|perkiraan)\b/i,
	hp: /\b(hp|handphone|android|aplikasi|offline|bluetooth|kamera|ponsel)\b/i
};

/** @type {{ q: string, a: string, cat: string, tanya: Set<string>, jawab: Set<string> }[] | null} */
let indeks = null;
/** @type {Map<string, number>} */
const jarang = new Map();
function muatIndeks() {
	if (indeks) return indeks;
	indeks = FAQS.map((f) => ({ q: f.q, a: f.a, cat: f.cat, tanya: new Set(pecah(f.q)), jawab: new Set(pecah(f.a)) }));
	for (const f of indeks) for (const k of new Set([...f.tanya, ...f.jawab])) jarang.set(k, (jarang.get(k) || 0) + 1);
	return indeks;
}
/** Kata langka lebih menentukan daripada kata umum. @param {string} k */
const bobot = (k) => Math.log(1 + FAQS.length / (jarang.get(k) || 0.5));

/**
 * FAQ yang paling mirip dengan pertanyaan.
 * @param {string} teks
 * @param {number} [maks]
 * @returns {{ q: string, a: string, skor: number }[]}  skor 0–1
 */
export function cariBantuan(teks, maks = 3) {
	const daftar = muatIndeks();
	const kata = pecah(teks.replace(/\b(?:h?utang(?:nya)?|kasbon|bon|ngutang)\b(?=.*\b(?:pelanggan|pembeli|customer|orang)\b)|\b(?:pelanggan|pembeli|orang)\s+(?:yang\s+)?(?:nge?utang|h?utang|kasbon)\b/gi, 'tagihan piutang'));
	if (!kata.length) return [];
	const total = kata.reduce((a, k) => a + bobot(k), 0);
	const tanyaSebab = /\b(kenapa|mengapa|knp|kok|tidak\s+bisa|gagal|ditolak)\b/i.test(teks);
	return daftar
		.map((f) => {
			const kena = kata.filter((k) => f.tanya.has(k));
			const lewatJawaban = kata.filter((k) => !f.tanya.has(k) && f.jawab.has(k));
			const tertutup = (kena.reduce((a, k) => a + bobot(k), 0) + 0.45 * lewatJawaban.reduce((a, k) => a + bobot(k), 0)) / total;
			const isi = [...f.tanya].reduce((a, k) => a + bobot(k), 0) || 1;
			const padat = kena.reduce((a, k) => a + bobot(k), 0) / isi;
			return { q: f.q, a: f.a, skor: kena.length ? (0.7 * tertutup + 0.3 * padat) * (/^Kenapa/.test(f.q) === tanyaSebab ? 1 : 0.7) * (MODUL_KHUSUS[f.cat] && !MODUL_KHUSUS[f.cat].test(teks) ? 0.6 : 1) : 0 };
		})
		.filter((x) => x.skor > 0.2)
		.sort((a, b) => b.skor - a.skor)
		.slice(0, maks);
}

/**
 * Jawaban panduan bila ada FAQ yang benar-benar cocok; bila cuma mirip, pilihannya ditawarkan (tawarkan = true).
 * @param {string} teks
 * @param {boolean} [tawarkan]
 */
export function jawabBantuan(teks, tawarkan = false) {
	// Keluhan soal aplikasinya sendiri
	if (/\b(aplikasi\w*|app|web|website|sistem|ai|chat|server|bizgrow)\b.*\b(error|eror|lemot|lambat|lelet|macet|hang|rusak|gangguan|down|tidak\s+bisa\s+(dibuka|jalan|masuk))\b/i.test(teks)) {
		return { reply: 'Maaf ya kak 🙏 Coba muat ulang halamannya dan periksa sambungan internet dulu. Kalau masih sama, laporkan ke tim dengan menyebut halaman dan jamnya, panduannya ada di tombol di bawah.', suggestions: ['Bagaimana menghubungi tim Bizgrow?', 'Aplikasi tidak bisa terhubung ke server. Apa yang dicek?'], intent: 'instan:bantuan' };
	}
	const [a, b, c, d] = cariBantuan(/\b(?:kamu|ai|asisten|bot)\b.*\bbisa\s+(?:apa|ngapain|bantu)|^bisa\s+(?:apa|ngapain|bantu\s+apa)/i.test(teks) ? 'apa saja yang bisa dilakukan asisten AI' : teks, 4);
	if (!a || a.skor < 0.7 || (b && a.skor - b.skor < 0.1 && a.skor < 0.97)) {
		if (!tawarkan || !a || a.skor < 0.4) return null;
		return { reply: 'Panduan yang mana kak? Ketuk salah satu, atau cari di [Pusat Bantuan](/help).', suggestions: [a, b, c, d].filter((x) => x && x.skor > 0.3).map((x) => x.q), intent: 'klarifikasi:bantuan' };
	}
	return { reply: `**${a.q}**\n\n${a.a}\n\n*Dari [Pusat Bantuan](/help).*`, suggestions: [b, c].filter((x) => x && x.skor > 0.3).map((x) => x.q), intent: 'instan:bantuan' };
}

// ─── Hitungan sederhana ─────────────────────────────────────────────────────

/** @typedef {{ pesan: string, unit: { id: number, nama_unit: string, slug: string } | null, unitIds: number[], userId: number, topik: string[], periode: { mulai: string, akhir: string }[] }} Masukan */

const KATA_BANDING = /^(bandingkan|banding|dibanding(kan)?|perbandingan|vs|versus|dan|dengan|sama|terhadap|daripada|dari|antara|tolong|coba|berapa|kak|omzet|omset|penjualan|pemasukan|pendapatan|pengeluaran|biaya|laba|untung|keuntungan|selisih|transaksi|usaha|saya|nya|gimana|bagaimana|naik|turun|atau|apa|tidak|sudah|belum|kah|lebih|besar|kecil|tinggi|rendah|banyak|sedikit|mana|bulan|minggu|tahun|hari|ini|itu|lalu|kemarin|kemaren|sebelumnya|kemarennya|tanggal|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|\d+)$/;

/**
 * "bandingkan omzet bulan ini dan bulan lalu": dua periode, satu ukuran → dihitung langsung.
 * @param {{ pesan: string, unit: any, periode: { label: string, mulai: string, akhir: string }[] }} m
 */
export async function jawabBanding(m) {
	const t = m.pesan.toLowerCase();
	if (!m.unit || m.periode.length < 2 || m.periode.length > 4 || !/\b(banding\w*|dibanding\w*|perbandingan|vs|versus|daripada|lebih\s+\w+)\b/.test(t) || butuhKeputusan(t)) return null;
	const kata = t.split(/[^a-z0-9]+/).filter(Boolean);
	if (kata.some((k) => !KATA_BANDING.test(k))) return null;
	const ukuran = [
		{ ada: /\b(omzet|omset|penjualan|pemasukan|pendapatan)\b/.test(t), nama: 'Omzet', nilai: (/** @type {any} */ x) => x.masuk },
		{ ada: /\b(pengeluaran|biaya)\b/.test(t), nama: 'Pengeluaran', nilai: (/** @type {any} */ x) => x.keluar },
		{ ada: /\b(laba|untung|keuntungan|selisih)\b/.test(t), nama: 'Selisih masuk dan keluar', nilai: (/** @type {any} */ x) => x.masuk - x.keluar }
	];
	const besar = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);
	const pakai = ukuran.some((u) => u.ada) ? ukuran.filter((u) => u.ada) : ukuran;
	const kal = kalender();
	const urut = [...m.periode].sort((a, b) => (a.mulai < b.mulai ? 1 : -1));
	if (urut.length > 2) {
		const h = await angkaJendela(eq(transaksi.unitId, m.unit.id), urut);
		return { reply: `${pakai.map((u) => `**${u.nama}**\n${urut.map((p, i) => `- ${besar(p.label)}: **${rp(u.nilai(h[i]))}**`).join('\n')}`).join('\n\n')}${urut[0].akhir === kal.besok ? `\n\n${besar(urut[0].label)} belum selesai, jadi angkanya masih bisa bertambah.` : ''}${CATATAN}`, suggestions: ['Kenapa omzet naik atau turun?'], intent: 'instan:banding' };
	}
	const [baru, lama] = urut;
	if (baru.mulai === lama.mulai) return null;
	// Periode yang masih berjalan dibandingkan sampai kemarin dengan tanggal yang sama sebelumnya
	const penuh = baru.akhir === kal.besok ? hariPenuh(baru, kal) : null;
	const setara = penuh ? periodeSebelumnya(penuh, kal) : null;
	const adil = penuh && setara && setara.mulai === lama.mulai && setara.akhir < lama.akhir;
	const hasil = await angkaJendela(eq(transaksi.unitId, m.unit.id), [baru, lama, ...(adil ? [penuh, setara] : [])]);
	// Panjang periodenya tidak sama (hari ini vs minggu lalu): totalnya tidak adil, bandingkan rata-rata per hari
	const hari = [baru, lama].map((p) => Math.max(1, Math.round((Date.parse(p.akhir) - Date.parse(p.mulai)) / 864e5)));
	const bedaPanjang = Math.max(...hari) > Math.min(...hari) * 1.15;
	const beda = (/** @type {number} */ a, /** @type {number} */ b) => {
		if (a === b) return 'sama persis';
		const persen = b > 0 ? Math.round((Math.abs(a - b) / b) * 100) : null;
		return `**${a > b ? 'naik' : 'turun'} ${rp(Math.abs(a - b))}**${persen === null ? '' : ` (${persen < 1 ? 'kurang dari 1' : persen}%)`}`;
	};
	const bagian = pakai.map((u) => {
		const baris = [`**${u.nama}**`, `- ${besar(baru.label)}: **${rp(u.nilai(hasil[0]))}**`, `- ${besar(lama.label)}: **${rp(u.nilai(hasil[1]))}**`];
		if (adil) baris.push(`- Dibanding ${lama.label.startsWith('Minggu') || lama.label.startsWith('minggu') ? 'hari' : 'tanggal'} yang sama (sampai kemarin): ${rp(u.nilai(hasil[2]))} vs ${rp(u.nilai(hasil[3]))} → ${beda(u.nilai(hasil[2]), u.nilai(hasil[3]))}`);
		else if (!hasil[1].n) baris.push(`- Belum ada catatan pada ${lama.label}, jadi belum bisa dibandingkan`);
		else if (bedaPanjang) baris.push(`- Rata-rata per hari: ${rp(u.nilai(hasil[0]) / hari[0])} vs ${rp(u.nilai(hasil[1]) / hari[1])} → ${beda(Math.round(u.nilai(hasil[0]) / hari[0]), Math.round(u.nilai(hasil[1]) / hari[1]))}`);
		else baris.push(`- ${besar(baru.label)} ${beda(u.nilai(hasil[0]), u.nilai(hasil[1]))}`);
		return baris.join('\n');
	});
	const catat = [
		baru.akhir === kal.besok ? `${besar(baru.label)} belum selesai, jadi ${adil ? 'yang adil adalah perbandingan tanggal yang sama' : 'angkanya masih bisa bertambah'}.` : '',
		pakai.some((u) => u.nama.startsWith('Selisih')) ? 'Selisih ini arus kas, belum laba bersih.' : ''
	].filter(Boolean).join(' ');
	return { reply: `${bagian.join('\n\n')}${catat ? `\n\n${catat}` : ''}${CATATAN}`, suggestions: ['Kenapa omzet naik atau turun?', 'Produk terlaris bulan ini'], intent: 'instan:banding' };
}

/** Angka uang di kalimat, untuk dibuang saat mencari nama produk */
const UANG = /(?:rp\.?\s*)?\d[\d.,]*\s*(?:rb|ribu|k|jt|juta|%|persen)?\b%?/g;

/**
 * "kalau jual es teh 13rb untung tidak", "teh tarik saya naikin 2rb untungnya jadi berapa", "diskon 10% masih
 * untung tidak", "jual 10 es teh untungnya berapa", "bandingkan es teh dan teh tarik".
 * @param {Masukan} m @param {string} t
 */
async function hitungProduk(m, t) {
	const banding = /\b(banding\w*|vs|versus)\b/.test(t);
	const untung = /\b(untung(nya)?|rugi|laba(nya)?|cuan|margin(nya)?)\b/.test(t);
	if (!banding && !untung) return null;
	if (/\b(kenapa|mengapa|knp|saran\w*|sebaiknya|mending\w*|bagusnya|menurut\w*|kemahalan|kemurahan|strategi|biar|supaya)\b/.test(t)) return null;
	const daftar = await daftarProdukLengkap(eq(products.unitId, /** @type {any} */ (m.unit).id));
	const cocok = /** @type {any[]} */ (produkDisebut(t.replace(UANG, ' '), daftar, 5));
	if (!cocok.length) return null;

	if (banding) {
		const kal = kalender();
		if (cocok.length === 1 && m.periode.length === 2) return produkPerPeriode(m, cocok[0]);
		if (cocok.length < 2 || m.periode.length > 1) return null;
		const p = m.periode[0] ?? { label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -29), akhir: kal.besok };
		const jual = await db
			.select({ id: transaksi.productId, qty: sql`SUM(COALESCE(${transaksi.qty}, 1))`, total: sql`SUM(${transaksi.nominal})` })
			.from(transaksi)
			.where(and(eq(transaksi.unitId, /** @type {any} */ (m.unit).id), eq(transaksi.kategoriTrx, 'MASUK'), inArray(transaksi.productId, cocok.map((x) => String(x.id))), gte(transaksi.tanggal, `${p.mulai} 00:00:00`), lt(transaksi.tanggal, `${p.akhir} 00:00:00`)))
			.groupBy(transaksi.productId);
		const baris = cocok.map((x) => {
			const j = jual.find((r) => String(r.id) === String(x.id));
			return { nama: x.nama, qty: Number(j?.qty || 0), total: Number(j?.total || 0), untung: x.beli > 0 ? x.harga - x.beli : null, harga: x.harga, stok: x.stok };
		});
		const juara = [...baris].sort((a, b) => b.total - a.total)[0];
		return {
			reply: `Perbandingan ${/** @type {any} */ (p).label}:\n\n${baris.map((b) => `- **${b.nama}**: terjual **${ID(b.qty)}**, omzet **${rp(b.total)}**, harga ${rp(b.harga)}${b.untung === null ? ', modal belum diisi' : `, untung ${rp(b.untung)} per barang`}${b.stok === undefined || b.stok === null ? '' : `, stok ${ID(Number(b.stok))}`}`).join('\n')}${juara.total > 0 ? `\n\nOmzet terbesar: **${juara.nama}**.` : ''}${CATATAN}`,
			suggestions: [`Lebih baik fokus jual ${cocok[0].nama} atau ${cocok[1].nama}?`, 'Produk terlaris bulan ini'],
			intent: 'instan:banding_produk'
		};
	}

	const persen = /(\d{1,3}(?:[.,]\d+)?)\s*(?:%|persen)/.exec(t);
	const nominal = nominalDariTeks(t.replace(/\d{1,3}(?:[.,]\d+)?\s*(?:%|persen)/g, ' '));
	const naik = /\b(naik(in|kan)?|dinaik(in|kan|an)|menaikkan|tambah(in)?|lebih\s+mahal)\b/.test(t);
	const turun = /\b(turun(in|kan)?|diturun(in|kan)|diskon|potong(an)?|dipotong|kurang(i|in)?|lebih\s+murah|promo)\b/.test(t);
	const jumlah = !persen && !naik && !turun && !(nominal > 0) ? /\b(\d{1,4})\s*(?:porsi|cup|gelas|pcs|biji|buah|bungkus|botol)?\b/.exec(t) : null;
	/** @type {((p: any) => number) | null} */
	let hargaBaru = null;
	let judul = '';
	if (persen && (naik || turun)) {
		const x = Number(persen[1].replace(',', '.')) / 100;
		if (x <= 0 || x > 1) return null;
		hargaBaru = (p) => Math.round(p.harga * (naik && !turun ? 1 + x : 1 - x));
		judul = `Kalau harganya ${naik && !turun ? 'naik' : 'dipotong'} **${persen[1]}%**`;
	} else if (nominal > 0 && (naik || turun) && !/\b(jadi|menjadi|ke)\s*(?:rp\.?\s*)?\d/.test(t)) {
		hargaBaru = (p) => p.harga + (naik && !turun ? nominal : -nominal);
		judul = `Kalau harganya ${naik && !turun ? 'naik' : 'turun'} **${rp(nominal)}**`;
	} else if (nominal > 0 && /\b(jual|dijual|harga(nya)?|jadi|menjadi)\b/.test(t)) {
		hargaBaru = () => nominal;
		judul = `Kalau dijual **${rp(nominal)}**`;
	} else if (jumlah && /\b(jual|dijual|laku|terjual)\b/.test(t) && !m.periode.length) {
		const n = Number(jumlah[1]);
		const baris = cocok.map((p) => (p.beli > 0 ? `- **${p.nama}**: ${ID(n)} × ${rp(p.harga - p.beli)} = ${p.harga >= p.beli ? 'untung' : 'rugi'} **${rp(Math.abs(n * (p.harga - p.beli)))}** (omzet ${rp(n * p.harga)})` : `- **${p.nama}**: modalnya belum diisi di halaman Produk, jadi untungnya belum bisa dihitung.`));
		return { reply: `Kalau terjual **${ID(n)}**:\n\n${baris.join('\n')}\n\nBelum termasuk gaji, listrik, dan biaya lain.${CATATAN}`, suggestions: ['Produk margin paling besar'], intent: 'instan:coba_jumlah' };
	}
	// "untung teh tarik bulan ini", "untung teh tarik berapa"
	if (!hargaBaru && !/\d/.test(t.replace(/\b(20\d\d|\d{1,2})\b(?=\s*(?:hari|bulan|minggu|jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des))/g, '')) && m.periode.length <= 1 && !/\b(paling|ter\w+|semua|total|usaha|toko)\b/.test(t)) return produkPerPeriode(m, ...cocok);
	if (!hargaBaru) return null;
	const baris = cocok.map((p) => {
		const h = /** @type {(p: any) => number} */ (hargaBaru)(p);
		if (!(p.beli > 0)) return `- **${p.nama}**: modalnya belum diisi di halaman Produk, jadi untungnya belum bisa dihitung.`;
		if (h <= 0) return `- **${p.nama}**: harganya jadi ${rp(h)}, tidak masuk akal kak. Harga sekarang ${rp(p.harga)}.`;
		const laba = h - p.beli;
		const beda = h - p.harga;
		return `- **${p.nama}** (modal ${rp(p.beli)}): ${judul.startsWith('Kalau dijual') ? '' : `harga jadi **${rp(h)}**, `}${laba > 0 ? `untung **${rp(laba)}** per barang, margin ${Math.round((laba / h) * 100)}%` : laba === 0 ? '**impas**, tidak ada untungnya' : `**rugi ${rp(-laba)}** per barang`}. Harga sekarang ${rp(p.harga)}${beda ? `, berarti ${beda > 0 ? 'naik' : 'turun'} ${rp(Math.abs(beda))}` : ', sama saja'}.`;
	});
	return { reply: `${judul}:\n\n${baris.join('\n')}\n\nModal dari harga beli di halaman Produk, belum termasuk gaji, listrik, dan biaya lain.${CATATAN}`, suggestions: [`Sebaiknya ${cocok[0].nama} dijual berapa?`, 'Produk margin paling besar'], intent: 'instan:coba_harga' };
}

/**
 * Terjual, omzet, dan untung kotor produk pada satu atau beberapa periode (bawaan: 30 hari terakhir).
 * @param {Masukan} m @param {...any} daftar
 */
async function produkPerPeriode(m, ...daftar) {
	const kal = kalender();
	/** @type {any[]} */
	const periode = m.periode.length ? [...m.periode].sort((a, b) => (a.mulai < b.mulai ? 1 : -1)) : [{ label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -29), akhir: kal.besok }];
	const hasil = await Promise.all(periode.map((p) => db
		.select({ id: transaksi.productId, qty: sql`SUM(COALESCE(${transaksi.qty}, 1))`, total: sql`SUM(${transaksi.nominal})` })
		.from(transaksi)
		.where(and(eq(transaksi.unitId, /** @type {any} */ (m.unit).id), eq(transaksi.kategoriTrx, 'MASUK'), inArray(transaksi.productId, daftar.map((x) => String(x.id))), gte(transaksi.tanggal, `${p.mulai} 00:00:00`), lt(transaksi.tanggal, `${p.akhir} 00:00:00`)))
		.groupBy(transaksi.productId)));
	const bagian = daftar.map((x) => {
		const baris = periode.map((p, i) => {
			const j = hasil[i].find((r) => String(r.id) === String(x.id));
			const qty = Number(j?.qty || 0);
			const total = Number(j?.total || 0);
			const laba = total - qty * x.beli;
			return `- ${p.label.charAt(0).toUpperCase() + p.label.slice(1)}: terjual **${ID(qty)}**, omzet **${rp(total)}**${x.beli > 0 ? `, ${laba < 0 ? 'rugi' : 'untung'} **${rp(Math.abs(laba))}**` : ''}`;
		});
		return `**${x.nama}** ${x.beli > 0 ? `(harga ${rp(x.harga)}, modal ${rp(x.beli)}, ${x.harga >= x.beli ? 'untung' : 'rugi'} ${rp(Math.abs(x.harga - x.beli))} per barang)` : '(modal belum diisi di halaman Produk, jadi untungnya belum bisa dihitung)'}\n${baris.join('\n')}`;
	});
	const berjalan = periode.length > 1 && periode[0].akhir === kal.besok && periode[0].mulai !== kal.hariIni ? 'Periode terbaru belum selesai, jadi angkanya masih bisa bertambah. ' : '';
	return { reply: `${bagian.join('\n\n')}\n\n${berjalan}Dihitung dari penjualan yang dicatat dengan nama produknya dan modal yang sekarang, belum termasuk gaji, listrik, dan biaya lain.${CATATAN}`, suggestions: ['Produk margin paling besar', `Sebaiknya ${daftar[0].nama} dijual berapa?`], intent: 'instan:untung_produk' };
}

/**
 * "target 5jt bulan ini sudah tercapai belum", "kurang berapa lagi buat capai 6jt", "target omzet bulan ini berapa".
 * @param {Masukan} m @param {string} t @param {number} nominal
 */
async function cekTarget(m, t, nominal) {
	const tanyaTarget = /\btarget\w*\b/.test(t) && /\bberapa\b/.test(t) && !(nominal > 0) && !/\b(sales|penjual|karyawan)\b/.test(t);
	const capai = /\b(ter)?(capai|penuhi|kejar|tembus)\b|\bmencapai\b|\bkurang\s+berapa\b/.test(t) && nominal > 0 && !/\b(utang|hutang|piutang|bayar|cara|gimana|bagaimana|kenapa|saran|strategi|bisa|supaya|biar)\b/.test(t);
	if ((!tanyaTarget && !capai) || m.periode.length > 1) return null;
	const kal = kalender();
	const p = m.periode[0] ?? { mulai: kal.awalBulan, akhir: kal.besok };
	const bulanIni = p.mulai === kal.awalBulan;
	if (!bulanIni && !(p.mulai === kal.hariIni && capai)) return null;
	const target = capai ? nominal : targetBulananOtomatis(/** @type {any} */ (m.unit).modal_awal);
	const [r] = await angkaJendela(eq(transaksi.unitId, /** @type {any} */ (m.unit).id), [{ label: '', mulai: p.mulai, akhir: kal.besok }]);
	const sisa = target - r.masuk;
	const sisaHari = new Date(Date.UTC(kal.y, kal.m0 + 1, 0)).getUTCDate() - kal.d + 1;
	const kapan = bulanIni ? 'bulan ini' : 'hari ini';
	return {
		reply: `${capai ? '' : `Target omzet bulan ini **${rp(target)}** (dihitung otomatis dari modal awal, minimal Rp10.000.000).\n\n`}Omzet ${kapan} sudah **${rp(r.masuk)}**, ${sisa <= 0 ? `jadi **sudah tercapai** 🎉 lewat ${rp(-sisa)}.` : `atau ${Math.floor((r.masuk / target) * 100)}% dari ${rp(target)}. Kurang **${rp(sisa)}** lagi${bulanIni ? `, kira-kira **${rp(Math.ceil(sisa / sisaHari))} per hari** untuk ${sisaHari} hari tersisa (termasuk hari ini)` : ''}.`}${CATATAN}`,
		suggestions: sisa > 0 ? ['Saran supaya target tercapai', 'Hari apa paling ramai?'] : ['Produk terlaris bulan ini'],
		intent: 'instan:target'
	};
}

/**
 * @param {Masukan} m
 * @returns {Promise<{ reply: string, suggestions: string[], intent: string } | null>}
 */
export async function jawabHitungan(m) {
	const t = m.pesan.toLowerCase();
	const nominal = nominalDariTeks(t);
	if (!m.unit) return null;
	const produk = await hitungProduk(m, t);
	if (produk) return produk;
	const capaian = await cekTarget(m, t, nominal);
	if (capaian) return capaian;
	if (!(nominal > 0) || butuhKeputusan(t)) return null;
	const kal = kalender();
	const kondisi = eq(transaksi.unitId, m.unit.id);
	const uang = UANG;

	// ── "target jualan besok 100rb", "pengen omzet 2jt sehari" ──
	if (/\b(target(nya|kan)?|pengen|pingin|kepengen|ingin|mau)\b/.test(t) && /\b(omzet|omset|jualan|penjualan|pemasukan|pendapatan)\b/.test(t)) {
		const hari = /\b(sebulan|per\s*bulan|bulan\s+(ini|depan)|bulanan)\b/.test(t) ? 30 : /\b(seminggu|per\s*minggu|minggu\s+(ini|depan))\b/.test(t) ? 7 : 1;
		const perHari = nominal / hari;
		const mulai = geserHari(kal.hariIni, -30);
		const rows = await db
			.select({ tgl: sql`DATE_FORMAT(${transaksi.tanggal}, '%Y-%m-%d')`, total: sql`SUM(${transaksi.nominal})`, n: sql`COUNT(*)` })
			.from(transaksi)
			.where(and(kondisi, eq(transaksi.kategoriTrx, 'MASUK'), gte(transaksi.tanggal, `${mulai} 00:00:00`), lt(transaksi.tanggal, `${kal.hariIni} 00:00:00`)))
			.groupBy(sql`DATE_FORMAT(${transaksi.tanggal}, '%Y-%m-%d')`);
		if (rows.length < 3) return null;
		const total = rows.reduce((a, r) => a + Number(r.total), 0);
		const rata = total / rows.length;
		const perTrx = total / rows.reduce((a, r) => a + Number(r.n), 0);
		const kena = rows.filter((r) => Number(r.total) >= perHari).length;
		const beda = Math.round(((perHari - rata) / rata) * 100);
		return {
			reply: `Target **${rp(nominal)}**${hari > 1 ? ` (sekitar ${rp(perHari)} per hari)` : ' sehari'} ${beda > 0 ? `**${beda}% di atas** rata-rata sekarang` : beda < 0 ? `**${-beda}% di bawah** rata-rata sekarang, jadi biasanya sudah tercapai` : 'sama dengan rata-rata sekarang'}.\n\n- Rata-rata per hari berjualan: **${rp(rata)}** (30 hari terakhir)\n- Hari yang sudah mencapai angka itu: **${kena} dari ${rows.length} hari**\n- Kira-kira butuh **${ID(Math.ceil(perHari / perTrx))} transaksi** sehari, dengan rata-rata ${rp(perTrx)} per transaksi\n\nTarget ini belum saya simpan di mana pun.${CATATAN}`,
			suggestions: [`Saran supaya omzet naik jadi ${rp(perHari)} sehari`, 'Hari apa paling ramai?'],
			intent: 'instan:target'
		};
	}

	// ── "harga gula naik jadi 18rb", "supplier nawarin kopi 90rb per kg", "harga kopi di sebelah 20rb" ──
	const sebelah = /\b(sebelah|tetangga|saingan|kompetitor|pesaing|orang\s+lain|(?:toko|warung|tempat)\s+(?:lain|depan))\b/.test(t);
	if (sebelah || /\b(harga|pasar|nawarin|nawari|menawarkan|supplier|pemasok|agen)\b/.test(t)) {
		const barang = t
			.replace(uang, ' ')
			.replace(/\b(harga(nya)?|jual(nya)?|di|pasar(an)?|sekarang|skrg|naik|turun|jadi|menjadi|per|kilo|kg|kilogram|liter|dus|pak|biji|pcs|nawarin|nawari|menawarkan|supplier|pemasok|agen|sebelah|tetangga|saingan|kompetitor|pesaing|orang|lain|toko|warung|lagi|sudah|udah|nih|kak|ya|segitu|sampai|katanya|mau|akan|hari|ini)\b/g, ' ')
			.replace(/[^a-z\s]/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
		if (barang.length < 3 || barang.split(' ').length > 4) return null;
		if (sebelah) {
			const daftar = await daftarProdukLengkap(eq(products.unitId, m.unit.id));
			const kata = barang.split(' ').filter((k) => k.length >= 3);
			const mirip = produkDisebut(barang, daftar, 5);
			const milik = (mirip.length ? mirip : daftar.filter((/** @type {any} */ p) => kata.every((k) => String(p.nama).toLowerCase().includes(k))).slice(0, 5)).filter((/** @type {any} */ p) => p.harga > 0);
			// Bukan barang jualan sendiri ("harga gula di toko sebelah") → dibandingkan dengan pembelian di bawah
			if (milik.length) return { reply: `Harga di sana **${rp(nominal)}**, dibanding harga kakak:\n\n${milik.map((/** @type {any} */ p) => `- **${p.nama}** ${rp(p.harga)} → kakak ${p.harga === nominal ? 'sama' : `${p.harga < nominal ? 'lebih murah' : 'lebih mahal'} **${rp(Math.abs(p.harga - nominal))}**`}${p.beli > 0 ? `, untung ${rp(p.harga - p.beli)} per barang` : ''}`).join('\n')}${CATATAN}`, suggestions: [`Sebaiknya harga ${barang} saya diubah tidak?`, 'Produk margin paling besar'], intent: 'instan:banding_harga' };
		}
		const beli = await db
			.select({ tgl: sql`DATE_FORMAT(${transaksi.tanggal}, '%d/%m/%Y')`, n: transaksi.nominal, ket: transaksi.keterangan })
			.from(transaksi)
			.where(and(kondisi, eq(transaksi.kategoriTrx, 'KELUAR'), like(transaksi.keterangan, `%${barang.replace(/[%_\\]/g, '')}%`)))
			.orderBy(desc(transaksi.tanggal), desc(transaksi.id))
			.limit(3);
		return {
			reply: `${beli.length ? `Pembelian **${barang}** terakhir yang tercatat:\n\n${beli.map((b) => `- ${b.tgl}: **${rp(Number(b.n))}** (${b.ket})`).join('\n')}\n\nBandingkan dengan harga ${rp(nominal)} itu sesuai jumlah belinya ya kak.` : `Belum ada catatan membeli **${barang}**, jadi harga ${rp(nominal)} itu belum bisa saya bandingkan.`} Info harga ini tidak saya catat sebagai transaksi.${CATATAN}`,
			suggestions: [`Apa dampaknya kalau harga ${barang} jadi ${rp(nominal)}?`, `beli ${barang} ${rp(nominal)}`],
			intent: 'instan:harga_bahan'
		};
	}
	return null;
}

// ─── Data modul ─────────────────────────────────────────────────────────────

/** "VOUCHER AKTIF: A 10%; B 5%" → judul tebal + daftar. @param {string} teks */
function rapikanData(teks) {
	return teks
		.split('\n')
		.map((baris) => {
			const m = /^([A-Z][A-Z\s()/0-9]+?)(\s*\([^)]*\))?:\s*(.*)$/.exec(baris);
			if (!m) return baris;
			const judul = m[1].charAt(0) + m[1].slice(1).toLowerCase();
			const isi = m[3].split('; ').filter(Boolean);
			return `**${judul.replace(/\b(cs|po|kpi|crm)\b/gi, (x) => x.toUpperCase())}**${m[2] ? m[2] : ''}${isi.length > 1 ? `\n${isi.map((x) => `- ${x}`).join('\n')}` : `: ${isi[0] ?? '-'}`}`;
		})
		.join('\n\n');
}

/** @type {Record<string, string>} */
const STATUS_ABSEN = { present: 'tepat waktu', late: 'terlambat', absent: 'tidak masuk', on_leave: 'cuti' };

/** Anggaran bulan ini, terpakai (dari jurnal, sama dengan halaman Anggaran), dan sisanya. @param {number} unitId */
async function jawabAnggaran(unitId) {
	const kal = kalender();
	const daftar = await db
		.select({ coaId: budgetItems.coaId, akun: chartOfAccounts.namaAkun, saldo: chartOfAccounts.normalBalance, bulan: budgetItems.bulan, n: budgetItems.nominal })
		.from(budgetItems)
		.innerJoin(chartOfAccounts, eq(chartOfAccounts.id, budgetItems.coaId))
		.where(and(eq(budgetItems.unitId, unitId), eq(budgetItems.tahun, kal.y), inArray(budgetItems.bulan, [0, kal.m0 + 1])))
		.orderBy(asc(chartOfAccounts.namaAkun))
		.limit(50);
	if (!daftar.length) return { reply: `Belum ada anggaran untuk bulan ini kak. Buat dulu di Master Data → Anggaran.${CATATAN}`, suggestions: ['Bagaimana membuat anggaran dan memantau pemakaiannya?'], intent: 'instan:anggaran' };
	const pakai = async (/** @type {string} */ mulai) => {
		const rows = await db
			.select({ coaId: journalEntryLines.coaId, d: sql`SUM(${journalEntryLines.debit})`, k: sql`SUM(${journalEntryLines.kredit})` })
			.from(journalEntryLines)
			.innerJoin(journalEntries, eq(journalEntryLines.journalId, journalEntries.id))
			.where(and(eq(journalEntries.unitId, unitId), eq(journalEntries.status, 'POSTED'), sql`${journalEntries.tanggal} >= ${mulai}`, sql`${journalEntries.tanggal} < ${kal.besok}`, inArray(journalEntryLines.coaId, daftar.map((b) => b.coaId))))
			.groupBy(journalEntryLines.coaId);
		return new Map(rows.map((r) => [r.coaId, Number(r.d || 0) - Number(r.k || 0)]));
	};
	const [bulan, tahun] = await Promise.all([pakai(kal.awalBulan), pakai(`${kal.y}-01-01`)]);
	const baris = daftar.map((b) => {
		const neto = (b.bulan === 0 ? tahun : bulan).get(b.coaId) || 0;
		const terpakai = b.saldo === 'KREDIT' ? -neto : neto;
		const sisa = Number(b.n) - terpakai;
		return `- **${b.akun}**${b.bulan === 0 ? ' (setahun)' : ''}: ${rp(terpakai)} dari ${rp(Number(b.n))}, ${sisa >= 0 ? `sisa **${rp(sisa)}**` : `**lewat ${rp(-sisa)}**`}`;
	});
	return { reply: `Anggaran bulan ini:\n\n${baris.join('\n')}${CATATAN}`, suggestions: ['Pengeluaran terbesar bulan ini'], intent: 'instan:anggaran' };
}

/**
 * Pertanyaan data satu modul ("gaji karyawan berapa", "voucher yang aktif apa saja") → datanya langsung.
 * @param {Masukan} m
 * @returns {Promise<{ reply: string, suggestions: string[], intent: string } | null>}
 */
export async function jawabModul(m) {
	const t = m.pesan.toLowerCase();
	const topik = m.topik.filter((x) => x !== 'bantuan');
	if (!topik.length || butuhKeputusan(t) || t.split(/\s+/).length > 9) return null;

	if (/^(?:apa(?:kah)?\s+)?(?:bisa|boleh)\b/.test(t)) return null;
	if (/\banggaran\b|\bbudget\b/.test(t) && m.unit) return jawabAnggaran(m.unit.id);
	if (/\bgaji\w*\b/.test(t) && !/\b(sudah|belum|potongan|tunjangan|slip|lembur)\b/.test(t)) {
		const aktif = await db.select({ nama: employees.fullName, posisi: employees.position, gaji: employees.salary }).from(employees).where(and(kondisiKaryawan({ unitId: m.unit?.id ?? null, unitIds: m.unitIds, userId: m.userId }), eq(employees.status, 'active'))).orderBy(desc(employees.salary)).limit(200);
		if (!aktif.length) return { reply: 'Belum ada karyawan aktif yang terdaftar kak. Tambahkan dulu di halaman SDM.', suggestions: ['Bagaimana menambah karyawan?'], intent: 'instan:gaji' };
		const kata = new Set(t.split(/[^a-z]+/));
		const orang = aktif.filter((e) => String(e.nama || '').toLowerCase().split(/\s+/).some((k) => k.length >= 3 && kata.has(k)));
		const baris = (/** @type {typeof aktif} */ d) => d.slice(0, 20).map((e) => `- **${e.nama}**${e.posisi ? ` (${e.posisi})` : ''}: ${rp(Number(e.gaji || 0))}`).join('\n') + (d.length > 20 ? `\n- dan ${d.length - 20} lainnya` : '');
		const total = aktif.reduce((a, e) => a + Number(e.gaji || 0), 0);
		const isi = orang.length ? `Gaji pokok per bulan:\n\n${baris(orang)}` : `Total gaji pokok **${aktif.length} karyawan aktif**: **${rp(total)}** per bulan.\n\n${baris(aktif)}`;
		return { reply: `${isi}\n\nAngka ini gaji pokok di data SDM, belum termasuk tunjangan, lembur, dan potongan.${CATATAN}`, suggestions: ['Siapa yang belum absen hari ini?', 'Pengeluaran bulan ini'], intent: 'instan:gaji' };
	}

	const lingkup = { unitId: m.unit?.id ?? null, unitIds: m.unitIds, userId: m.userId };
	const kal = kalender();
	const hariIni = m.periode.every((p) => p.mulai === kal.hariIni);
	// Absensi satu hari tertentu (bawaan: hari ini)
	const satuHari = m.periode.length === 1 && geserHari(m.periode[0].mulai, 1) === m.periode[0].akhir ? m.periode[0] : null;
	if ((hariIni || satuHari) && /\b(absen|absensi|hadir|masuk\s+kerja|telat|terlambat)\b/.test(t) && topik.includes('karyawan')) {
		const tanggal = satuHari?.mulai ?? kal.hariIni;
		const kapan = tanggal === kal.hariIni ? 'hari ini' : tanggal === kal.kemarin ? 'kemarin' : tanggal.split('-').reverse().join('/');
		const [aktif, absen] = await Promise.all([
			db.select({ id: employees.id, nama: employees.fullName }).from(employees).where(and(kondisiKaryawan(lingkup), eq(employees.status, 'active'))).limit(200),
			db.select({ id: employees.id, nama: employees.fullName, st: attendance.status, masuk: attendance.checkIn }).from(attendance).innerJoin(employees, eq(attendance.employeeId, employees.id)).where(and(kondisiKaryawan(lingkup), gte(attendance.checkIn, `${tanggal} 00:00:00`), lt(attendance.checkIn, `${geserHari(tanggal, 1)} 00:00:00`))).limit(200)
		]);
		const sudah = new Set(absen.map((a) => a.id));
		const belum = aktif.filter((e) => !sudah.has(e.id));
		const isiBelum = belum.length ? `**${tanggal === kal.hariIni ? 'Belum' : 'Tidak'} absen ${kapan} (${belum.length}):** ${belum.map((e) => e.nama).join(', ')}` : `Semua karyawan aktif absen ${kapan} 👍`;
		const isiSudah = absen.length ? `**Sudah absen (${sudah.size}):**\n${absen.map((a) => `- ${a.nama}: ${String(a.masuk).slice(11, 16)} (${STATUS_ABSEN[a.st ?? ''] ?? a.st ?? '-'})`).join('\n')}` : '';
		if (/\b(telat|terlambat)\b/.test(t)) {
			const telat = absen.filter((a) => a.st === 'late');
			return { reply: `${telat.length ? `**Terlambat ${kapan} (${telat.length}):**\n${telat.map((a) => `- ${a.nama}: ${String(a.masuk).slice(11, 16)}`).join('\n')}` : `Tidak ada yang tercatat terlambat ${kapan}.${absen.length ? '' : ' Belum ada absen yang masuk juga.'}`}${CATATAN}`, suggestions: ['Siapa yang belum absen hari ini?'], intent: 'instan:absensi' };
		}
		return { reply: `${aktif.length ? [isiBelum, isiSudah].filter(Boolean).join('\n\n') : 'Belum ada karyawan aktif yang terdaftar kak.'}${CATATAN}`, suggestions: ['Total gaji karyawan per bulan'], intent: 'instan:absensi' };
	}

	// Data modul adalah keadaan sekarang: pertanyaan dengan periode lain atau peringkat diserahkan ke model
	if (!hariIni || /\b(paling|ter(tinggi|rendah|baik|banyak|sedikit|besar|kecil|rajin|lama)|rata-rata|banding\w*|minggu|bulan|tahun)\b/.test(t)) return null;
	const utama = topik[0] === 'karyawan' ? (topik.find((x) => x === 'kpi' || x === 'penggajian') ?? 'karyawan') : topik[0];
	const r = await dataModul(utama, lingkup);
	if (!r?.teks) return null;
	return { reply: `${rapikanData(r.teks)}${CATATAN}`, suggestions: r.saran, intent: `instan:${utama}` };
}
