/**
 * Balasan chat yang tidak perlu model sama sekali: sapaan, panduan pemakaian (dari Pusat Bantuan), hitungan
 * sederhana (target, coba harga, harga bahan), dan data modul (karyawan, supplier, voucher, …).
 *
 * Pembagian kerja: server memberi DATA dan HITUNGAN, model hanya dipakai untuk KEPUTUSAN (kenapa, sebaiknya apa).
 */
import { and, desc, eq, gte, like, lt, sql } from 'drizzle-orm';
import { db } from '$lib/server/drizzle';
import { attendance, employees, products, transaksi } from '$lib/server/schema';
import { FAQS } from '$lib/bantuanKonten.js';
import { kalender, geserHari, hariPenuh, periodeSebelumnya } from '$lib/server/chatKonteks';
import { angkaJendela, dataModul, kondisiKaryawan, produkDisebut } from '$lib/server/chatData';
import { daftarProdukLengkap } from '$lib/server/chatRinci';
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
	/\b(cara(nya)?|gimana|bagaimana|biar|supaya|agar|bisa)\b.*\b(naik(kan|in)?|menaikkan|tingkatkan|meningkatkan|tambah\s+(ramai|rame|laku|laris|untung)|ramai|rame|laku|laris|untung|hemat|menghemat|irit|berkembang|maju|cuan|menarik|bersaing|mengurangi|kurangi|nekan|menekan|bertahan)\b/i.test(teks);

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
	if (/^(ok|sip|siap|mantap|baik|good|nice|wah|wkwk|haha)/.test(t)) return { reply: 'Siap kak 👍 Mau cek atau catat apa lagi?', suggestions: saran, intent: 'sapaan' };
	const salam = /assalamu/.test(t) ? 'Waalaikumsalam' : `Selamat ${waktu}`;
	return {
		reply: `${salam} kak! 👋 Saya siap bantu${k.unit ? ` **${k.unit}**` : ''}.\n\nKakak bisa langsung:\n- **Mencatat**, misalnya *"beli gula 50rb"* atau *"jual 3 es teh"*\n- **Tanya angka**, misalnya *"omzet minggu ini"* atau *"stok yang mau habis"*\n- **Minta saran**, misalnya *"kenapa omzet turun?"*`,
		suggestions: saran,
		intent: 'sapaan'
	};
}

// ─── Panduan dari Pusat Bantuan ─────────────────────────────────────────────

const ABAI = new Set('bagaimana gimana cara caranya apa apakah saja aja yang di ke dari untuk buat dan atau itu ini saya aku kak dong ya nih sih bisa mau ingin tolong jelaskan dimana mana kenapa mengapa kapan dengan lewat pada adalah ada kalau kalo langkah tutorial panduan letak halaman menu fitur dong gmn dgn supaya agar biar jika tidak pakai memakai pake'.split(' '));
/** Kata yang berbeda tetapi maksudnya sama */
const SAMA = new Map(Object.entries({ nambah: 'tambah', bikin: 'buat', masukin: 'catat', input: 'catat', hapusin: 'hapus', ganti: 'ubah', edit: 'ubah', rubah: 'ubah', mengedit: 'ubah', karyawan: 'karyawan', pegawai: 'karyawan', staf: 'karyawan', staff: 'karyawan', hutang: 'utang', kasir: 'kasir', pos: 'kasir', nota: 'struk', barang: 'produk', menu: 'produk', cetak: 'cetak', print: 'cetak', ngeprint: 'cetak', unduh: 'ekspor', download: 'ekspor', export: 'ekspor', excel: 'excel', sandi: 'password', diskon: 'diskon', cabang: 'unit', usaha: 'unit', bisnis: 'unit', toko: 'unit', langganan: 'paket', logout: 'keluar', gajian: 'gaji', kasih: 'beri', ngasih: 'beri', scan: 'pindai', absen: 'absensi', ngutang: 'utang', nyicil: 'cicil', kirimin: 'kirim', wa: 'whatsapp', ig: 'instagram', posting: 'posting', promo: 'voucher' }));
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

/** @type {{ q: string, a: string, tanya: Set<string>, jawab: Set<string> }[] | null} */
let indeks = null;
/** @type {Map<string, number>} */
const jarang = new Map();
function muatIndeks() {
	if (indeks) return indeks;
	indeks = FAQS.map((f) => ({ q: f.q, a: f.a, tanya: new Set(pecah(f.q)), jawab: new Set(pecah(f.a)) }));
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
	const kata = pecah(teks);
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
			return { q: f.q, a: f.a, skor: kena.length ? (0.7 * tertutup + 0.3 * padat) * (/^Kenapa/.test(f.q) === tanyaSebab ? 1 : 0.7) : 0 };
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
	const [a, b, c] = cariBantuan(/\b(?:kamu|ai|asisten|bot)\b.*\bbisa\s+(?:apa|ngapain|bantu)|^bisa\s+(?:apa|ngapain|bantu\s+apa)/i.test(teks) ? 'apa saja yang bisa dilakukan asisten AI' : teks);
	if (!a || a.skor < 0.6 || (b && a.skor - b.skor < 0.04 && a.skor < 0.95)) {
		if (!tawarkan || !a || a.skor < 0.4) return null;
		return { reply: 'Panduan yang mana kak? Ketuk salah satu, atau cari di [Pusat Bantuan](/help).', suggestions: [a, b, c].filter((x) => x && x.skor > 0.3).map((x) => x.q), intent: 'klarifikasi:bantuan' };
	}
	return { reply: `**${a.q}**\n\n${a.a}\n\n*Dari [Pusat Bantuan](/help).*`, suggestions: [b, c].filter((x) => x && x.skor > 0.3).map((x) => x.q), intent: 'instan:bantuan' };
}

// ─── Hitungan sederhana ─────────────────────────────────────────────────────

/** @typedef {{ pesan: string, unit: { id: number, nama_unit: string, slug: string } | null, unitIds: number[], userId: number, topik: string[], periode: { mulai: string, akhir: string }[] }} Masukan */

const KATA_BANDING = /^(bandingkan|banding|dibanding(kan)?|perbandingan|vs|versus|dan|dengan|sama|terhadap|daripada|dari|antara|tolong|coba|berapa|kak|omzet|omset|penjualan|pemasukan|pendapatan|pengeluaran|biaya|laba|untung|keuntungan|selisih|transaksi|usaha|saya|nya|gimana|bagaimana|naik|turun|atau|apa|lebih|besar|kecil|tinggi|rendah|banyak|sedikit|mana|bulan|minggu|tahun|hari|ini|itu|lalu|kemarin|kemaren|sebelumnya|kemarennya|tanggal|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|\d+)$/;

/**
 * "bandingkan omzet bulan ini dan bulan lalu": dua periode, satu ukuran → dihitung langsung.
 * @param {{ pesan: string, unit: any, periode: { label: string, mulai: string, akhir: string }[] }} m
 */
export async function jawabBanding(m) {
	const t = m.pesan.toLowerCase();
	if (!m.unit || m.periode.length !== 2 || !/\b(banding\w*|dibanding\w*|perbandingan|vs|versus|daripada|lebih\s+\w+)\b/.test(t) || butuhKeputusan(t)) return null;
	const kata = t.split(/[^a-z0-9]+/).filter(Boolean);
	if (kata.some((k) => !KATA_BANDING.test(k))) return null;
	const ukuran = [
		{ ada: /\b(omzet|omset|penjualan|pemasukan|pendapatan)\b/.test(t), nama: 'Omzet', nilai: (/** @type {any} */ x) => x.masuk },
		{ ada: /\b(pengeluaran|biaya)\b/.test(t), nama: 'Pengeluaran', nilai: (/** @type {any} */ x) => x.keluar },
		{ ada: /\b(laba|untung|keuntungan|selisih)\b/.test(t), nama: 'Selisih masuk dan keluar', nilai: (/** @type {any} */ x) => x.masuk - x.keluar }
	];
	const pakai = ukuran.some((u) => u.ada) ? ukuran.filter((u) => u.ada) : ukuran;
	const kal = kalender();
	const [baru, lama] = [...m.periode].sort((a, b) => (a.mulai < b.mulai ? 1 : -1));
	if (baru.mulai === lama.mulai) return null;
	// Periode yang masih berjalan dibandingkan sampai kemarin dengan tanggal yang sama sebelumnya
	const penuh = baru.akhir === kal.besok ? hariPenuh(baru, kal) : null;
	const setara = penuh ? periodeSebelumnya(penuh, kal) : null;
	const adil = penuh && setara && setara.mulai === lama.mulai && setara.akhir < lama.akhir;
	const hasil = await angkaJendela(eq(transaksi.unitId, m.unit.id), [baru, lama, ...(adil ? [penuh, setara] : [])]);
	const besar = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);
	const beda = (/** @type {number} */ a, /** @type {number} */ b) => {
		if (a === b) return 'sama persis';
		const persen = b > 0 ? Math.round((Math.abs(a - b) / b) * 100) : null;
		return `**${a > b ? 'naik' : 'turun'} ${rp(Math.abs(a - b))}**${persen === null ? '' : ` (${persen < 1 ? 'kurang dari 1' : persen}%)`}`;
	};
	const bagian = pakai.map((u) => {
		const baris = [`**${u.nama}**`, `- ${besar(baru.label)}: **${rp(u.nilai(hasil[0]))}**`, `- ${besar(lama.label)}: **${rp(u.nilai(hasil[1]))}**`];
		if (adil) baris.push(`- Dibanding ${lama.label.startsWith('Minggu') || lama.label.startsWith('minggu') ? 'hari' : 'tanggal'} yang sama (sampai kemarin): ${rp(u.nilai(hasil[2]))} vs ${rp(u.nilai(hasil[3]))} → ${beda(u.nilai(hasil[2]), u.nilai(hasil[3]))}`);
		else baris.push(`- ${besar(baru.label)} ${beda(u.nilai(hasil[0]), u.nilai(hasil[1]))}`);
		return baris.join('\n');
	});
	const catat = [
		baru.akhir === kal.besok ? `${besar(baru.label)} belum selesai, jadi ${adil ? 'yang adil adalah perbandingan tanggal yang sama' : 'angkanya masih bisa bertambah'}.` : '',
		pakai.some((u) => u.nama.startsWith('Selisih')) ? 'Selisih ini arus kas, belum laba bersih.' : ''
	].filter(Boolean).join(' ');
	return { reply: `${bagian.join('\n\n')}${catat ? `\n\n${catat}` : ''}${CATATAN}`, suggestions: ['Kenapa omzet naik atau turun?', 'Produk terlaris bulan ini'], intent: 'instan:banding' };
}

/**
 * @param {Masukan} m
 * @returns {Promise<{ reply: string, suggestions: string[], intent: string } | null>}
 */
export async function jawabHitungan(m) {
	const t = m.pesan.toLowerCase();
	const nominal = nominalDariTeks(t);
	if (!m.unit || !(nominal > 0) || butuhKeputusan(t)) return null;
	const kal = kalender();
	const kondisi = eq(transaksi.unitId, m.unit.id);
	const uang = /(?:rp\.?\s*)?\d[\d.,]*\s*(?:rb|ribu|k|jt|juta)?\b/g;

	// ── "kalau jual es teh 13rb untung tidak" ──
	if (/\b(kalau|kalo|misal(nya)?|andai(kan)?|seandainya)\b/.test(t) && /\b(jual|dijual|harga(nya)?)\b/.test(t) && /\b(untung|rugi|laba|cuan|margin)\b/.test(t)) {
		const daftar = await daftarProdukLengkap(eq(products.unitId, m.unit.id));
		const cocok = produkDisebut(t.replace(uang, ' '), daftar, 5);
		if (!cocok.length) return null;
		const baris = cocok.map((/** @type {any} */ p) => {
			if (!(p.beli > 0)) return `- **${p.nama}**: modalnya belum diisi di halaman Produk, jadi untungnya belum bisa dihitung.`;
			const laba = nominal - p.beli;
			const beda = nominal - p.harga;
			return `- **${p.nama}** (modal ${rp(p.beli)}): ${laba > 0 ? `untung **${rp(laba)}** per barang, margin ${Math.round((laba / nominal) * 100)}%` : laba === 0 ? '**impas**, tidak ada untungnya' : `**rugi ${rp(-laba)}** per barang`}. Harga sekarang ${rp(p.harga)}${beda ? `, berarti ${beda > 0 ? 'naik' : 'turun'} ${rp(Math.abs(beda))}` : ', sama saja'}.`;
		});
		return { reply: `Kalau dijual **${rp(nominal)}**:\n\n${baris.join('\n')}\n\nModal dari harga beli di halaman Produk, belum termasuk gaji, listrik, dan biaya lain.${CATATAN}`, suggestions: [`Sebaiknya ${cocok[0].nama} dijual berapa?`, 'Produk margin paling besar'], intent: 'instan:coba_harga' };
	}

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
	const sebelah = /\b(sebelah|tetangga|saingan|kompetitor|pesaing|orang\s+lain|toko\s+lain|warung\s+lain)\b/.test(t);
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
			if (!milik.length) return null;
			return { reply: `Harga di sana **${rp(nominal)}**, dibanding harga kakak:\n\n${milik.map((/** @type {any} */ p) => `- **${p.nama}** ${rp(p.harga)} → kakak ${p.harga === nominal ? 'sama' : `${p.harga < nominal ? 'lebih murah' : 'lebih mahal'} **${rp(Math.abs(p.harga - nominal))}**`}${p.beli > 0 ? `, untung ${rp(p.harga - p.beli)} per barang` : ''}`).join('\n')}${CATATAN}`, suggestions: [`Sebaiknya harga ${barang} saya diubah tidak?`, 'Produk margin paling besar'], intent: 'instan:banding_harga' };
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

/**
 * Pertanyaan data satu modul ("gaji karyawan berapa", "voucher yang aktif apa saja") → datanya langsung.
 * @param {Masukan} m
 * @returns {Promise<{ reply: string, suggestions: string[], intent: string } | null>}
 */
export async function jawabModul(m) {
	const t = m.pesan.toLowerCase();
	const topik = m.topik.filter((x) => x !== 'bantuan');
	if (!topik.length || butuhKeputusan(t) || t.split(/\s+/).length > 9) return null;

	if (/\bgaji\w*\b/.test(t) && !/\b(sudah|belum|dibayar|bayar|potongan|tunjangan|slip|lembur)\b/.test(t)) {
		const aktif = await db.select({ nama: employees.fullName, posisi: employees.position, gaji: employees.salary }).from(employees).where(and(kondisiKaryawan({ unitId: m.unit?.id ?? null, unitIds: m.unitIds, userId: m.userId }), eq(employees.status, 'active'))).limit(200);
		if (!aktif.length) return { reply: 'Belum ada karyawan aktif yang terdaftar kak. Tambahkan dulu di halaman SDM.', suggestions: ['Bagaimana menambah karyawan?'], intent: 'instan:gaji' };
		const kata = new Set(t.split(/[^a-z]+/));
		const orang = aktif.filter((e) => String(e.nama || '').toLowerCase().split(/\s+/).some((k) => k.length >= 3 && kata.has(k)));
		const baris = (/** @type {typeof aktif} */ d) => d.slice(0, 20).map((e) => `- **${e.nama}**${e.posisi ? ` (${e.posisi})` : ''}: ${rp(Number(e.gaji || 0))}`).join('\n');
		const total = aktif.reduce((a, e) => a + Number(e.gaji || 0), 0);
		const isi = orang.length ? `Gaji pokok per bulan:\n\n${baris(orang)}` : `Total gaji pokok **${aktif.length} karyawan aktif**: **${rp(total)}** per bulan.\n\n${baris(aktif)}`;
		return { reply: `${isi}\n\nAngka ini gaji pokok di data SDM, belum termasuk tunjangan, lembur, dan potongan.${CATATAN}`, suggestions: ['Siapa yang belum absen hari ini?', 'Pengeluaran bulan ini'], intent: 'instan:gaji' };
	}

	const lingkup = { unitId: m.unit?.id ?? null, unitIds: m.unitIds, userId: m.userId };
	const kal = kalender();
	const hariIni = m.periode.every((p) => p.mulai === kal.hariIni);
	if (hariIni && /\b(absen|absensi|hadir|masuk\s+kerja|telat|terlambat)\b/.test(t) && topik.includes('karyawan')) {
		const [aktif, absen] = await Promise.all([
			db.select({ id: employees.id, nama: employees.fullName }).from(employees).where(and(kondisiKaryawan(lingkup), eq(employees.status, 'active'))).limit(200),
			db.select({ id: employees.id, nama: employees.fullName, st: attendance.status, masuk: attendance.checkIn }).from(attendance).innerJoin(employees, eq(attendance.employeeId, employees.id)).where(and(kondisiKaryawan(lingkup), gte(attendance.checkIn, `${kal.hariIni} 00:00:00`))).limit(200)
		]);
		const sudah = new Set(absen.map((a) => a.id));
		const belum = aktif.filter((e) => !sudah.has(e.id));
		const isiBelum = belum.length ? `**Belum absen hari ini (${belum.length}):** ${belum.map((e) => e.nama).join(', ')}` : 'Semua karyawan aktif sudah absen hari ini 👍';
		const isiSudah = absen.length ? `**Sudah absen (${sudah.size}):**\n${absen.map((a) => `- ${a.nama}: ${String(a.masuk).slice(11, 16)} (${a.st})`).join('\n')}` : '';
		return { reply: `${aktif.length ? [isiBelum, isiSudah].filter(Boolean).join('\n\n') : 'Belum ada karyawan aktif yang terdaftar kak.'}${CATATAN}`, suggestions: ['Total gaji karyawan per bulan'], intent: 'instan:absensi' };
	}

	// Data modul adalah keadaan sekarang: pertanyaan dengan periode lain atau peringkat diserahkan ke model
	if (!hariIni || /\b(paling|ter(tinggi|rendah|baik|banyak|sedikit|besar|kecil|rajin|lama)|rata-rata|banding\w*|minggu|bulan|tahun)\b/.test(t)) return null;
	const utama = topik[0] === 'karyawan' ? (topik.find((x) => x === 'kpi' || x === 'penggajian') ?? 'karyawan') : topik[0];
	const r = await dataModul(utama, lingkup);
	if (!r?.teks) return null;
	return { reply: `${rapikanData(r.teks)}${CATATAN}`, suggestions: r.saran, intent: `instan:${utama}` };
}
