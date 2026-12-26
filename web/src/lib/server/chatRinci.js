/**
 * Jawaban pasti dari basis data untuk pertanyaan rinci: hari tertinggi, rata-rata harian, per cara bayar, per jam,
 * daftar transaksi, HPP dan margin, harga termahal, nilai stok, barang yang tidak laku, gabungan semua unit.
 * Tanpa ini data tersebut tidak pernah sampai ke model, sehingga jawabannya hanya bisa dikarang.
 */
import { db } from '$lib/server/drizzle';
import { and, asc, desc, eq, gte, inArray, isNull, lt, notExists, sql } from 'drizzle-orm';
import { transaksi, products, unitBisnis, chartOfAccounts, posOrders, posPayments } from '$lib/server/schema';
import { geserHari, namaHari, selisihHari } from '$lib/server/chatKonteks';
import { nominalDariTeks } from '$lib/server/aiTransaksi';
import { produkDisebut, rincianAngka, rp } from '$lib/server/chatData';

const CATATAN = '\n\n*⚡ Dihitung langsung dari data, tanpa AI.*';
const ID = (/** @type {number} */ n) => n.toLocaleString('id-ID');
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tglId = (/** @type {string} */ ymd) => `${Number(ymd.slice(8, 10))} ${BULAN[Number(ymd.slice(5, 7)) - 1]} ${ymd.slice(0, 4)}`;
const hariId = (/** @type {string} */ ymd) => `${namaHari(new Date(`${ymd.slice(0, 10)}T00:00:00Z`).getUTCDay())}, ${tglId(ymd)}`;
const jam2 = (/** @type {number} */ n) => String(n).padStart(2, '0');

const MASUK = /\b(omzet|omset|pemasukan|pendapatan|penjualan|penghasilan|uang\s+masuk|jualan)\b/;
const KELUAR = /\b(pengeluaran|biaya|beban|belanja|uang\s+keluar)\b/;
const TINGGI = /\b(tertinggi|terbesar|terbanyak|paling\s+(tinggi|besar|gede|banyak))\b/;
const RENDAH = /\b(terendah|terkecil|tersedikit|paling\s+(rendah|kecil|sedikit|dikit))\b/;
const WAKTU_HARI = { pagi: [5, 11], siang: [11, 15], sore: [15, 18], malam: [18, 24] };

/** Kata yang hanya dimengerti oleh jawaban rinci. */
const KATA_RINCI = new Set(
	`tertinggi terbesar terbanyak terendah terkecil tersedikit tinggi besar gede rendah kecil sedikit dikit hari tanggal kapan rata-rata rata per harian sehari tiap setiap
	qris tunai cash transfer metode pembayaran bayar lewat via pakai cara jam pukul pagi siang sore malam terakhir terbaru baru riwayat daftar list pembeli pelanggan orang
	transaksi transaksinya catatan mahal murah termahal termurah bawah atas kurang lebih hpp modal modalnya margin marginnya pokok nilai kosong habis tidak numpuk mengendap belum pernah harian bulan bulanan metode menurut berdasarkan pukul sampai hingga paling untung semua
	apa siapa mana dengan cabang unit gabungan seluruh semua rincian rinci detail kategori datang nomor jenis macam item menunya produknya barangnya biasanya`.split(/\s+/)
);

/**
 * @param {{
 *   t: string, asing: string[], kondisiTrx: any, kondisiProduk: any, unit: { id: number, slug: string, nama_unit: string } | null, unitIds: number[],
 *   periode: { label: string, mulai: string, akhir: string }[], kal: ReturnType<typeof import('$lib/server/chatKonteks').kalender>
 * }} m
 * @returns {Promise<{ reply: string, suggestions: string[], intent: string } | null>}
 */
export async function jawabRinci(m) {
	const { t, kal } = m;
	const sisaAsing = m.asing.filter((k) => !KATA_RINCI.has(k) && !/^(rp)?\d+[a-z]{0,6}$/.test(k) && !/^(rb|ribu|k|jt|juta|rp|rupiah|harx)$/.test(k));
	const masuk = MASUK.test(t);
	const keluar = KELUAR.test(t);
	const untung = /\b(untung|laba|keuntungan|profit|cuan)\b/.test(t);
	const tautan = m.unit ? `\n\n[Riwayat Transaksi](/finance/${m.unit.slug}/history)` : '';
	const bulanIni = { label: 'bulan ini', mulai: kal.awalBulan, akhir: kal.besok };
	const rapi = (/** @type {{ label: string, mulai: string, akhir: string }} */ p) => p.label.replace(/\s*\(.*\)$/, '');
	const rentang = (/** @type {{ mulai: string, akhir: string }} */ p) => [gte(transaksi.tanggal, p.mulai + ' 00:00:00'), lt(transaksi.tanggal, p.akhir + ' 00:00:00')];
	const jawab = (/** @type {string} */ reply, /** @type {string} */ jenis, suggestions = ['Omzet bulan ini', 'Produk terlaris bulan ini']) => ({ reply: reply + CATATAN, suggestions, intent: `instan:${jenis}` });

	// ── HPP, margin, untung per barang ──
	const daftar = /\b(hpp|margin|modal|pokok|mahal|murah|termahal|termurah|harga|produk|menu|barang|item|stok|untung|laba|numpuk|mengendap|tidak\s+laku)\b/.test(t) ? await daftarProdukLengkap(m.kondisiProduk) : [];
	if (/\b(hpp|margin(nya)?|harga\s+(modal|pokok|beli)|modal(nya)?|untung(nya)?\s+(per|tiap|setiap)|(laba|untung)\s+per)\b/.test(t) && !m.periode.length) {
		const cocok = produkDisebut(t, daftar, 5);
		if (cocok.length && !kataLuar(m.asing, cocok).length) {
			const baris = cocok.map((/** @type {any} */ p) => {
				if (!(p.beli > 0)) return `• **${p.nama}**: harga jual ${rp(p.harga)}, harga modal **belum diisi** jadi marginnya belum bisa dihitung.`;
				const laba = p.harga - p.beli;
				return `• **${p.nama}**: modal **${rp(p.beli)}**, harga jual ${rp(p.harga)}, untung **${rp(laba)}** per barang (margin ${p.harga > 0 ? Math.round((laba / p.harga) * 100) : 0}%).`;
			});
			return jawab(`${baris.join('\n')}\n\nModal diambil dari harga beli di halaman Produk, belum termasuk gaji, listrik, dan biaya lain.`, 'margin', ['Produk terlaris bulan ini', 'Produk apa yang paling mahal?']);
		}
	}
	if (sisaAsing.length) {
		// "nilai stok es teh manis"
		const satu = /\bnilai\b.*\bstok\b/.test(t) ? produkDisebut(t, daftar, 5) : [];
		if (satu.length && !kataLuar(m.asing, satu).length) return jawab(satu.map((/** @type {any} */ p) => `• **${p.nama}**: stok ${ID(p.stok)} × harga jual ${rp(p.harga)} = **${rp(p.harga * Math.max(0, p.stok))}**${p.beli > 0 ? ` (menurut harga modal ${rp(p.beli * Math.max(0, p.stok))})` : ''}`).join('\n'), 'nilai_stok');
		return null;
	}

	// ── Daftar & jumlah produk, harga termahal/termurah, saringan harga ──
	const soalProduk = /\b(produk|menu|barang|item)\w*\b/.test(t);
	const jualan = daftar.filter((p) => p.jenis === 'BARANG_JADI');
	if (jualan.length && !masuk && !keluar && !m.periode.length) {
		const baris = (/** @type {typeof daftar} */ x) => x.slice(0, 15).map((p, i) => `${i + 1}. **${p.nama}** — ${rp(p.harga)}, stok ${ID(p.stok)}`).join('\n') + (x.length > 15 ? `\n…dan ${x.length - 15} produk lain di halaman Produk.` : '');
		if (/\b(margin(nya)?|hpp|modal(nya)?|pokok|untung(nya)?|laba)\b/.test(t)) {
			const rendah = RENDAH.test(t);
			const isi = jualan.filter((p) => p.beli > 0 && p.harga > 0).map((p) => ({ ...p, laba: p.harga - p.beli, persen: Math.round(((p.harga - p.beli) / p.harga) * 100) })).sort((a, b) => (rendah ? a.laba - b.laba : b.laba - a.laba));
			if (!isi.length || !(soalProduk || /\bsemua\b/.test(t))) return null;
			return jawab(`Untung per barang (harga jual − harga modal), ${rendah ? 'terkecil' : 'terbesar'} dulu:\n\n${isi.slice(0, 10).map((p, i) => `${i + 1}. **${p.nama}** — modal ${rp(p.beli)}, jual ${rp(p.harga)}, untung **${rp(p.laba)}** (${p.persen}%)`).join('\n')}${isi.length < jualan.length ? `\n\n${jualan.length - isi.length} produk belum punya harga modal, jadi belum dihitung.` : ''}`, 'margin');
		}
		if (/\bstok/.test(t) && (TINGGI.test(t) || RENDAH.test(t))) return jawab(`Stok ${RENDAH.test(t) ? 'paling sedikit' : 'paling banyak'}:\n\n${[...daftar].sort((a, b) => (RENDAH.test(t) ? a.stok - b.stok : b.stok - a.stok)).slice(0, 7).map((p, i) => `${i + 1}. **${p.nama}** — stok ${ID(p.stok)}`).join('\n')}`, 'stok');
		if (/\b(kedua|ketiga)\b/.test(t)) return null;
		if (/\b(termahal|paling\s+mahal)\b/.test(t)) return jawab(`Harga jual tertinggi:\n\n${baris([...jualan].sort((a, b) => b.harga - a.harga).slice(0, 5))}`, 'harga');
		if (/\b(termurah|paling\s+murah)\b/.test(t)) return jawab(`Harga jual terendah:\n\n${baris([...jualan].sort((a, b) => a.harga - b.harga).slice(0, 5))}`, 'harga');
		const batas = /\b(di\s*bawah|kurang\s+dari|di\s*atas|lebih\s+dari)\s+((?:rp\.?\s*)?\d.*)$/.exec(t);
		if (batas && /\bharga/.test(t)) {
			const n = nominalDariTeks(batas[2]);
			const bawah = /bawah|kurang/.test(batas[1]);
			if (n > 0) {
				const hasil = jualan.filter((p) => (bawah ? p.harga < n : p.harga > n)).sort((a, b) => a.harga - b.harga);
				return jawab(hasil.length ? `Ada **${hasil.length} produk** dengan harga jual ${bawah ? 'di bawah' : 'di atas'} ${rp(n)}:\n\n${baris(hasil)}` : `Tidak ada produk dengan harga jual ${bawah ? 'di bawah' : 'di atas'} ${rp(n)}.`, 'harga');
			}
		}
		if (/\b(nilai|total)\s+(semua\s+)?(stok|persediaan)\b|\b(stok|persediaan)\b.*\bnilai(nya)?\b/.test(t)) {
			const modal = daftar.reduce((a, p) => a + p.beli * Math.max(0, p.stok), 0);
			const jual = jualan.reduce((a, p) => a + p.harga * Math.max(0, p.stok), 0);
			const kosong = daftar.filter((p) => !(p.beli > 0) && p.stok > 0).length;
			return jawab(`Nilai stok saat ini **${rp(modal)}** menurut harga modal, atau **${rp(jual)}** bila semua barang jadi terjual dengan harga jual.${kosong ? `\n\n${kosong} produk belum punya harga modal, jadi nilai modalnya belum lengkap.` : ''}`, 'nilai_stok', ['Apa saja yang perlu di-restock?', 'Produk terlaris bulan ini']);
		}
		if (/\bstok(nya)?\b.*\b(kosong|habis)\b|\b(kosong|habis)\b.*\bstok|\b(produk|barang|menu)\b.*\b(kosong|habis)\b/.test(t) && !/\b(hampir|mau|akan|segera|kapan)\b/.test(t)) {
			const habis = daftar.filter((p) => p.stok <= 0);
			return jawab(habis.length ? `Ada **${habis.length} produk** yang stoknya kosong:\n\n${habis.slice(0, 15).map((p, i) => `${i + 1}. **${p.nama}**`).join('\n')}` : 'Tidak ada produk yang stoknya kosong kak 👍', 'stok', ['Apa saja yang perlu di-restock?']);
		}
		if (soalProduk && /\b(berapa|jumlah|ada\s+berapa)\b/.test(t) && !/\b(laku|terjual|stok|harga|untung|beli)\b/.test(t)) return jawab(`Ada **${ID(daftar.length)} produk** di unit ini${daftar.length !== jualan.length ? `, ${ID(jualan.length)} di antaranya untuk dijual` : ''}.`, 'produk');
		if (/\b(semua|daftar|list)\b.*\b(harga|menu|produk|barang)\b|\bharga\s+semua\b|\b(produk|menu|barang)\s+apa\s+(saja|aja)\b(?!.*\b(laku|laris|habis|restock|beli|dibeli)\b)|\bapa\s+(saja|aja)\s+(produk|menu|barang)/.test(t) && !/\b(laku|laris|restock|habis|untung)\b/.test(t)) return jawab(`${ID(jualan.length)} produk yang dijual:\n\n${baris(jualan)}`, 'harga');
	}

	// ── Barang yang tidak laku ──
	if (daftar.length && /\btidak\s+(laku|laris|terjual)\b|\bkurang\s+(laku|laris)\b|\bbelum\s+(pernah\s+)?(laku|terjual)\b|\b(numpuk|mengendap)\b|\bpaling\s+(sedikit|dikit)\s+(laku|terjual)\b|\b(terjual|laku)\s+paling\s+(sedikit|dikit)\b/.test(t)) {
		const p = m.periode[0] || (/\bbelum\s+pernah\b/.test(t) ? { label: 'sejak awal mencatat', mulai: '2015-01-01', akhir: kal.besok } : { label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -29), akhir: kal.besok });
		const rows = await db.select({ id: transaksi.productId, n: sql`SUM(COALESCE(${transaksi.qty}, 1))` }).from(transaksi).where(and(m.kondisiTrx, eq(transaksi.kategoriTrx, 'MASUK'), ...rentang(p))).groupBy(transaksi.productId);
		const laku = new Map(rows.map((r) => [String(r.id), Number(r.n)]));
		const urut = jualan.map((x) => ({ ...x, n: laku.get(x.id) || 0 })).sort((a, b) => a.n - b.n || b.stok - a.stok);
		const nol = urut.filter((x) => x.n === 0);
		const tampil = (nol.length >= 3 ? nol : urut).slice(0, 7);
		if (!tampil.length) return null;
		return jawab(`${nol.length ? `**${nol.length} produk tidak terjual sama sekali** ${rapi(p)}.` : `Semua produk ada penjualannya ${rapi(p)}.`} Yang paling sedikit laku:\n\n${tampil.map((x, i) => `${i + 1}. **${x.nama}** — ${ID(x.n)} terjual, sisa stok ${ID(x.stok)}`).join('\n')}`, 'tidak_laku', ['Tips menjual barang yang kurang laku', 'Produk terlaris bulan ini']);
	}

	// ── Laba kotor = omzet − modal barang: dihitung di Laporan Keuangan, jangan disamakan dengan selisih kas ──
	if (untung && /\bkotor\b/.test(t) && m.unit) return { reply: `Laba kotor (omzet dikurangi modal barang) dihitung di Laporan Keuangan kak, lengkap per periode.\n\n[Laporan Keuangan](/finance/${m.unit.slug}/laporan)`, suggestions: ['Untung bulan ini', 'Omzet bulan ini'], intent: 'instan:laba_kotor' };

	// ── Gabungan semua unit ──
	if (m.unitIds.length > 1 && (masuk || keluar || untung) && /\b(semua|seluruh|gabungan|total)\s+(cabang|unit|usaha|toko|bisnis)\b|\bgabungan\b/.test(t)) {
		const p = m.periode[0] || { label: 'hari ini', mulai: kal.hariIni, akhir: kal.besok };
		const rows = await db
			.select({ nama: unitBisnis.namaUnit, masuk: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`, keluar: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)` })
			.from(unitBisnis)
			.leftJoin(transaksi, and(eq(transaksi.unitId, unitBisnis.id), ...rentang(p)))
			.where(inArray(unitBisnis.id, m.unitIds))
			.groupBy(unitBisnis.id, unitBisnis.namaUnit);
		const nilai = (/** @type {any} */ r) => (keluar ? Number(r.keluar) : untung ? Number(r.masuk) - Number(r.keluar) : Number(r.masuk));
		const nama = keluar ? 'Pengeluaran' : untung ? 'Selisih pemasukan − pengeluaran' : 'Omzet';
		return jawab(`${nama} gabungan ${rows.length} unit ${rapi(p)}: **${rp(rows.reduce((a, r) => a + nilai(r), 0))}**\n\n${rows.map((r) => ({ nama: r.nama, v: nilai(r) })).sort((a, b) => b.v - a.v).map((r, i) => `${i + 1}. **${r.nama}** — ${rp(r.v)}`).join('\n')}`, 'gabungan');
	}

	const jenis = keluar && !masuk ? 'KELUAR' : 'MASUK';
	const namaJenis = jenis === 'KELUAR' ? 'Pengeluaran' : 'Omzet';
	const uang = masuk || keluar || untung;

	// ── Pengeluaran/pemasukan terbesar menurut keterangan ──
	if (keluar && !masuk && TINGGI.test(t) && !/\b(hari|harian|tanggal|kapan|rata|jam)\b/.test(t.replace(/\bhari\s+ini\b|\b\d+\s+hari\b|\btanggal\s+\d+/g, ' '))) {
		const p = m.periode[0] || bulanIni;
		const r = await rincianAngka(m.kondisiTrx, p, 'KELUAR', 5);
		if (!r.length) return jawab(`Belum ada pengeluaran tercatat ${rapi(p)}.`, 'rincian');
		return jawab(`Pengeluaran terbesar ${rapi(p)}, digabung menurut keterangan:\n\n${r.map((/** @type {any} */ x, /** @type {number} */ i) => `${i + 1}. **${String(x.ket).toLowerCase().replace(/^./, (c) => c.toUpperCase())}** — ${rp(x.total)} (${ID(Number(x.n))}x)`).join('\n')}${tautan}`, 'rincian', ['Pengeluaran bulan ini berapa?', 'Tips menghemat pengeluaran']);
	}

	// ── Per bulan: "bulan apa omzet paling tinggi", "omzet per bulan" ──
	const ringkas = untung ? 'Selisih pemasukan − pengeluaran' : namaJenis;
	const nilaiSql = untung ? sql`SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE -${transaksi.nominal} END)` : sql`SUM(${transaksi.nominal})`;
	const saringJenis = untung ? [] : [eq(transaksi.kategoriTrx, jenis)];
	if (uang && /\bbulan\s+(apa|mana)\b|\b(per|tiap|setiap)\s+bulan\b|\bbulanan\b/.test(t) && !/\brata\b/.test(t)) {
		const p = m.periode[0] || { label: '12 bulan terakhir', mulai: `${kal.y - (kal.m0 < 11 ? 1 : 0)}-${jam2(((kal.m0 + 1) % 12) + 1)}-01`, akhir: kal.besok };
		const bln = sql`DATE_FORMAT(${transaksi.tanggal}, '%Y-%m')`;
		const rows = await db.select({ bln, total: nilaiSql }).from(transaksi).where(and(m.kondisiTrx, ...saringJenis, ...rentang(p))).groupBy(bln);
		const data = rows.map((r) => ({ bln: String(r.bln), total: Number(r.total) })).sort((a, b) => a.bln.localeCompare(b.bln));
		if (!data.length) return jawab(`Belum ada transaksi tercatat ${rapi(p)}.`, 'per_bulan');
		const nama = (/** @type {string} */ b) => `${BULAN[Number(b.slice(5)) - 1]} ${b.slice(0, 4)}`;
		const urut = [...data].sort((a, b) => (RENDAH.test(t) ? a.total - b.total : b.total - a.total));
		const kini = kal.hariIni.slice(0, 7);
		return jawab(`${TINGGI.test(t) || RENDAH.test(t) ? `${ringkas} ${RENDAH.test(t) ? 'terendah' : 'tertinggi'}: **${nama(urut[0].bln)}**, **${rp(urut[0].total)}**.\n\n` : ''}${ringkas} per bulan, ${rapi(p)}:\n\n${data.slice(-12).map((x) => `• ${nama(x.bln)}: **${rp(x.total)}**${x.bln === kini ? ' (belum selesai)' : ''}`).join('\n')}`, 'per_bulan');
	}

	// ── Per hari: "omzet harian minggu ini" ──
	if (uang && /\b(harian|(per|tiap|setiap)\s+(hari|tanggal))\b/.test(t) && !/\brata\b/.test(t) && !TINGGI.test(t) && !RENDAH.test(t)) {
		const p = m.periode[0] || { label: '7 hari terakhir', mulai: geserHari(kal.hariIni, -6), akhir: kal.besok };
		const n = Math.min(selisihHari(p.mulai, p.akhir), 31);
		if (n < 2) return null;
		const hari = sql`DATE(${transaksi.tanggal})`;
		const mulai = geserHari(p.akhir, -n);
		const rows = await db.select({ hari, total: nilaiSql }).from(transaksi).where(and(m.kondisiTrx, ...saringJenis, ...rentang({ mulai, akhir: p.akhir }))).groupBy(hari);
		const peta = new Map(rows.map((r) => [String(r.hari).slice(0, 10), Number(r.total)]));
		const deret = Array.from({ length: n }, (_, i) => geserHari(mulai, i)).filter((d) => d <= kal.hariIni);
		return jawab(`${ringkas} per hari ${rapi(p)}${selisihHari(p.mulai, p.akhir) > 31 ? ' (31 hari terakhirnya)' : ''}:\n\n${deret.map((d) => `• ${hariId(d)}: **${rp(peta.get(d) || 0)}**`).join('\n')}`, 'per_hari');
	}

	// ── Hari dengan omzet/pengeluaran tertinggi atau terendah ──
	if (uang && (TINGGI.test(t) || RENDAH.test(t)) && !/\b(jam|bulan\s+(apa|mana)|minggu\s+(apa|mana)|rata)\b/.test(t)) {
		const p = m.periode[0] || bulanIni;
		if (selisihHari(p.mulai, p.akhir) < 2) return null;
		const hari = sql`DATE(${transaksi.tanggal})`;
		const nilai = untung ? sql`SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE -${transaksi.nominal} END)` : sql`SUM(${transaksi.nominal})`;
		const rows = await db.select({ hari, total: nilai }).from(transaksi).where(and(m.kondisiTrx, ...(untung ? [] : [eq(transaksi.kategoriTrx, jenis)]), ...rentang(p))).groupBy(hari);
		const rendah = RENDAH.test(t);
		const data = rows.map((r) => ({ hari: String(r.hari).slice(0, 10), total: Number(r.total) })).filter((x) => !rendah || x.hari !== kal.hariIni).sort((a, b) => (rendah ? a.total - b.total : b.total - a.total));
		if (!data.length) return jawab(`Belum ada transaksi tercatat ${rapi(p)}.`, 'puncak');
		return jawab(`${untung ? 'Selisih pemasukan − pengeluaran' : namaJenis} ${rendah ? 'terendah' : 'tertinggi'} ${rapi(p)}: **${rp(data[0].total)}** pada **${hariId(data[0].hari)}**.${data.length > 1 ? `\n\nBerikutnya:\n${data.slice(1, 4).map((x, i) => `${i + 2}. ${hariId(x.hari)} — ${rp(x.total)}`).join('\n')}` : ''}${rendah ? '\n\nHanya hari yang ada transaksinya; hari ini belum dihitung karena belum selesai.' : ''}`, 'puncak', ['Hari apa yang paling ramai?', 'Omzet bulan ini']);
	}

	// ── Rata-rata per hari ──
	if (uang && /\brata(-rata)?\b/.test(t) && !/\b(minggu|sebulan|seminggu|per\s+(bulan|transaksi|orang|pembeli|pelanggan)|tiap\s+bulan|jam)\b/.test(t.replace(/\b(minggu|bulan)\s+(ini|lalu|kemarin)\b/g, ' '))) {
		const p = m.periode[0] || { label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -30), akhir: kal.hariIni };
		// Hari ini belum selesai → tidak ikut dirata-rata, kecuali memang hanya hari ini
		const akhir = p.akhir > kal.hariIni && p.mulai < kal.hariIni ? kal.hariIni : p.akhir;
		const [r] = await db.select({ masuk: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`, keluar: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)`, hari: sql`COUNT(DISTINCT DATE(${transaksi.tanggal}))` }).from(transaksi).where(and(m.kondisiTrx, ...rentang({ mulai: p.mulai, akhir })));
		const total = untung ? Number(r.masuk) - Number(r.keluar) : jenis === 'KELUAR' ? Number(r.keluar) : Number(r.masuk);
		const n = selisihHari(p.mulai, akhir);
		const buka = Number(r.hari);
		if (!buka) return jawab(`Belum ada transaksi tercatat ${rapi(p)}.`, 'rata');
		return jawab(`Rata-rata ${untung ? 'selisih pemasukan − pengeluaran' : namaJenis.toLowerCase()} per hari ${rapi(p)}: **${rp(total / n)}** (${rp(total)} dibagi ${n} hari, ${tglId(p.mulai)} – ${tglId(geserHari(akhir, -1))}).${buka !== n ? `\n\nKalau hanya menghitung ${buka} hari yang ada transaksinya: **${rp(total / buka)}** per hari.` : ''}`, 'rata', ['Hari apa yang paling ramai?', 'Omzet bulan ini']);
	}

	// ── Per cara bayar ──
	if (uang && !untung && /\b(qris|tunai|cash|transfer|metode|cara\s+bayar|pembayaran)\b/.test(t)) {
		const p = m.periode[0] || bulanIni;
		const rows = await db.select({ metode: transaksi.metodeBayar, total: sql`SUM(${transaksi.nominal})`, n: sql`COUNT(*)` }).from(transaksi).where(and(m.kondisiTrx, eq(transaksi.kategoriTrx, jenis), ...rentang(p))).groupBy(transaksi.metodeBayar);
		const idAkun = rows.map((r) => String(r.metode || '')).filter((x) => /^\d+$/.test(x)).map(Number);
		const akun = idAkun.length ? await db.select({ id: chartOfAccounts.id, nama: chartOfAccounts.namaAkun }).from(chartOfAccounts).where(inArray(chartOfAccounts.id, idAkun)) : [];
		const namaAkun = new Map(akun.map((a) => [String(a.id), String(a.nama)]));
		/** @type {Map<string, { total: number, n: number }>} */
		const per = new Map();
		for (const r of rows) {
			const k = namaAkun.get(String(r.metode)) || (/^\d+$/.test(String(r.metode)) ? 'Akun lain' : /^(tunai|cash|kas)?$/i.test(String(r.metode || '')) ? 'Kas Tunai' : String(r.metode).toUpperCase());
			const x = per.get(k) || { total: 0, n: 0 };
			per.set(k, { total: x.total + Number(r.total), n: x.n + Number(r.n) });
		}
		if (!per.size) return jawab(`Belum ada ${namaJenis.toLowerCase()} tercatat ${rapi(p)}.`, 'metode');
		// Ditanya satu cara bayar → jawab itu dulu; QRIS dan transfer bisa tercatat di akun bank yang sama
		const satu = /\b(qris|transfer|tunai|cash)\b/.exec(t)?.[1];
		let awal = '';
		if (satu && !/\b(metode|cara\s+bayar|pembayaran)\b/.test(t)) {
			const jumlahkan = (/** @type {(k: string) => boolean} */ f) => [...per].filter(([k]) => f(k)).reduce((a, [, x]) => ({ total: a.total + x.total, n: a.n + x.n }), { total: 0, n: 0 });
			const tunai = (/** @type {string} */ k) => /kas|tunai|laci/i.test(k) && !/bank/i.test(k);
			const nama = satu === 'qris' ? 'QRIS' : satu;
			const tepat = jumlahkan((k) => (satu === 'qris' ? /qris/i.test(k) : satu === 'transfer' ? /transfer/i.test(k) : tunai(k)));
			const bank = satu === 'tunai' || satu === 'cash' ? { total: 0, n: 0 } : jumlahkan((k) => !tunai(k) && !(satu === 'qris' ? /qris/i : /transfer/i).test(k));
			// Pembayaran campur di Kasir (sebagian tunai, sebagian QRIS) hanya terlihat di rincian pembayaran kasir
			const ks = m.unit && jenis === 'MASUK' ? await kasirPerCara(m.unit.id, p, satu) : null;
			const kasir = ks?.n ? `Di Kasir tercatat **${rp(ks.total)}** dari ${ID(ks.n)} pesanan ${nama}.` : '';
			if (tepat.n) awal = `${namaJenis} ${nama} ${rapi(p)}: **${rp(tepat.total)}** dari ${ID(tepat.n)} transaksi.${bank.n ? ` Selain itu ada **${rp(bank.total)}** di akun bank atau cara bayar lain, yang bisa berisi QRIS maupun transfer.` : ''}\n\n`;
			else if (bank.n) awal = `${namaJenis} ${rapi(p)} yang masuk rekening atau nontunai: **${rp(bank.total)}** dari ${ID(bank.n)} transaksi. QRIS dan transfer tercatat di akun yang sama, jadi bagian ${nama} saja tidak bisa dipisah.\n\n`;
			else if (!kasir) awal = `Belum ada ${namaJenis.toLowerCase()} ${nama} yang tercatat ${rapi(p)}.\n\n`;
			if (kasir) awal += `${awal ? '' : `${namaJenis} ${nama} ${rapi(p)}: `}${kasir}\n\n`;
		}
		return jawab(`${awal}${namaJenis} ${rapi(p)} menurut akun atau cara bayar yang tercatat:\n\n${[...per].sort((a, b) => b[1].total - a[1].total).map(([k, x], i) => `${i + 1}. **${k}** — ${rp(x.total)} (${ID(x.n)} transaksi)`).join('\n')}\n\nQRIS dan transfer yang masuk ke rekening yang sama tercatat di akun bank yang sama.`, 'metode');
	}

	// ── Per jam atau bagian hari ──
	const bagian = /\b(pagi|siang|sore|malam)\b/.exec(t)?.[1];
	const jarak = /\b(?:jam|pukul)\s+(\d{1,2})\s*(?:sampai|hingga|-|s\/d)\s*(?:jam\s+|pukul\s+)?(\d{1,2})\b/.exec(t);
	const jam = jarak ? jarak[1] : /\b(?:jam|pukul)\s+(\d{1,2})\b/.exec(t)?.[1];
	if (uang && !untung && (bagian || (jam && Number(jam) < 24))) {
		const p = m.periode[0] || (/\btadi\b|\b(pagi|siang|sore|malam)\s+ini\b/.test(t) ? { label: 'hari ini', mulai: kal.hariIni, akhir: kal.besok } : { label: '30 hari terakhir', mulai: geserHari(kal.hariIni, -29), akhir: kal.besok });
		let [a, b] = jam ? [Number(jam), Number(jam) + 1] : WAKTU_HARI[/** @type {keyof typeof WAKTU_HARI} */ (bagian)];
		// "jam 7 malam" = 19, "jam 3 sore" = 15
		if (jam && bagian && /sore|malam/.test(bagian) && a >= 1 && a < 12) [a, b] = [a + 12, b + 12];
		if (jarak) {
			b = Number(jarak[2]);
			// "jam 12 sampai jam 2", "jam 7 sampai 9 malam"
			if (b <= a || (a >= 12 && b < 12)) b += 12;
			if (b <= a || b > 24) return null;
		}
		const J = sql`HOUR(${transaksi.tanggal})`;
		const [r] = await db.select({ total: sql`COALESCE(SUM(${transaksi.nominal}), 0)`, n: sql`COUNT(*)` }).from(transaksi).where(and(m.kondisiTrx, eq(transaksi.kategoriTrx, jenis), ...rentang(p), sql`${J} >= ${a}`, sql`${J} < ${b}`));
		return jawab(`${namaJenis} ${bagian && !jam ? `${bagian} hari ` : ''}(${jam2(a)}.00–${jam2(b % 24)}.00) ${rapi(p)}: **${rp(r.total)}** dari ${ID(Number(r.n))} transaksi.\n\nDihitung dari jam transaksi **dicatat**.`, 'per_jam', ['Jam berapa paling ramai?', 'Omzet hari ini']);
	}

	// ── Daftar dan jumlah transaksi ──
	const soalTrx = /\b(transaksi|riwayat|catatan)(nya)?\b/.test(t);
	const pembeli = /\bberapa\s+(orang\s+)?(pembeli|pelanggan|orang)\b|\b(pembeli|pelanggan)\b.*\bberapa\b/.test(t) && m.periode.length === 1;
	if ((soalTrx && !uang) || (pembeli && !uang)) {
		if (/\b(rata|jam|siapa)\b/.test(t)) return null;
		// Ada sebutan waktu yang tidak terbaca → jangan diam-diam dijawab dengan angka hari ini
		if (!m.periode.length && /\b(bulan|tahun|minggu|pekan)\b/.test(t)) return null;
		const akhir = /\b(terakhir|terbaru)\b/.test(t) && !m.periode.length;
		const p = m.periode[0] || (akhir ? { label: '', mulai: '2015-01-01', akhir: '2100-01-01' } : { label: 'hari ini', mulai: kal.hariIni, akhir: kal.besok });
		const besar = TINGGI.test(t);
		if (RENDAH.test(t)) return null;
		const arah = /\b(transaksi|uang)\s+(masuk|pemasukan)\b/.test(t) ? 'MASUK' : /\b(transaksi|uang)\s+(keluar|pengeluaran)\b/.test(t) ? 'KELUAR' : null;
		const batasTrx = /\b(di\s*bawah|kurang\s+dari|di\s*atas|lebih\s+dari)\s+((?:rp\.?\s*)?\d[\d.,]*\s*(?:rb|ribu|k|jt|juta)?)/.exec(t);
		const nilaiBatas = batasTrx ? nominalDariTeks(batasTrx[2]) : 0;
		if (batasTrx && !nilaiBatas) return null;
		const saring = [...(arah ? [eq(transaksi.kategoriTrx, arah)] : []), ...(batasTrx ? [/bawah|kurang/.test(batasTrx[1]) ? sql`${transaksi.nominal} < ${nilaiBatas}` : sql`${transaksi.nominal} > ${nilaiBatas}`] : [])];
		const ket = `${arah ? (arah === 'MASUK' ? ' uang masuk' : ' uang keluar') : ''}${batasTrx ? ` ${/bawah|kurang/.test(batasTrx[1]) ? 'di bawah' : 'di atas'} ${rp(nilaiBatas)}` : ''}`;
		const mintaN = Math.min(20, Number(/\b(\d{1,2})\s+(?:transaksi|catatan)\b/.exec(t)?.[1] || 0));
		const [[r], rows] = await Promise.all([
			db.select({ masuk: sql`COALESCE(SUM(${transaksi.kategoriTrx} = 'MASUK'), 0)`, keluar: sql`COALESCE(SUM(${transaksi.kategoriTrx} = 'KELUAR'), 0)` }).from(transaksi).where(and(m.kondisiTrx, ...saring, ...rentang(p))),
			db.select({ tanggal: transaksi.tanggal, jenis: transaksi.kategoriTrx, nominal: transaksi.nominal, ket: transaksi.keterangan }).from(transaksi).where(and(m.kondisiTrx, ...saring, ...rentang(p))).orderBy(...(besar ? [desc(transaksi.nominal)] : [desc(transaksi.tanggal), desc(transaksi.id)])).limit(mintaN || (akhir || besar ? 5 : 10))
		]);
		const n = Number(r.masuk) + Number(r.keluar);
		if (!n) return jawab(`Tidak ada transaksi${ket} tercatat ${rapi(p)}.${tautan}`, 'transaksi');
		if (pembeli) return jawab(`Ada **${ID(Number(r.masuk))} penjualan** tercatat ${rapi(p)}. Satu pembeli bisa tercatat lebih dari sekali, jadi ini jumlah transaksi, bukan jumlah orang.`, 'transaksi');
		const baris = rows.map((x, i) => `${i + 1}. ${tglId(String(x.tanggal))} ${String(x.tanggal).slice(11, 16)} — ${x.jenis === 'MASUK' ? '🟢 masuk' : '🔴 keluar'} **${rp(x.nominal)}** ${String(x.ket || '-').slice(0, 50)}`);
		return jawab(`${akhir ? `**${rows.length} transaksi${ket} terakhir**` : `${besar ? 'Transaksi terbesar' : 'Ada'} ${besar ? rapi(p) : `**${ID(n)} transaksi**${ket} ${rapi(p)}${arah ? '' : ` (${ID(Number(r.masuk))} masuk, ${ID(Number(r.keluar))} keluar)`}`}`}:\n\n${baris.join('\n')}${!akhir && !besar && n > rows.length ? `\n…dan ${ID(n - rows.length)} lagi di Riwayat Transaksi.` : ''}${tautan}`, 'transaksi');
	}
	return null;
}

/** Kata di luar nama produk dan istilah harga pokok. @param {string[]} asing @param {{ nama: string }[]} cocok */
function kataLuar(asing, cocok) {
	const nama = new Set(cocok.flatMap((p) => p.nama.toLowerCase().split(/[^a-z0-9]+/)));
	return asing.filter((k) => !nama.has(k) && !KATA_RINCI.has(k) && !/^(beli|satu|1|porsi|gelas|cup|pcs|biji|buah|bungkus|botol)$/.test(k));
}

/**
 * Pesanan kasir yang lunas dengan satu cara bayar. Pembayaran campur (sebagian tunai, sebagian QRIS) dihitung sebesar
 * bagiannya; tunai memakai total pesanan karena uang yang disodorkan bisa lebih besar.
 * @param {number} unitId @param {{ mulai: string, akhir: string }} p @param {string} cara
 */
async function kasirPerCara(unitId, p, cara) {
	const tunai = cara === 'tunai' || cara === 'cash';
	const pola = cara === 'qris' ? ['QRIS'] : tunai ? ['CASH', 'TUNAI'] : ['TRANSFER', 'BANK'];
	const lunas = [eq(posOrders.unitId, unitId), eq(posOrders.status, 'PAID'), gte(posOrders.createdAt, p.mulai + ' 00:00:00'), lt(posOrders.createdAt, p.akhir + ' 00:00:00')];
	const [[rinci], [utama]] = await Promise.all([
		tunai ? [{ total: 0, n: 0 }] : db.select({ total: sql`COALESCE(SUM(${posPayments.amount}), 0)`, n: sql`COUNT(DISTINCT ${posOrders.id})` }).from(posPayments).innerJoin(posOrders, eq(posOrders.id, posPayments.orderId)).where(and(...lunas, inArray(sql`UPPER(${posPayments.method})`, pola))),
		db.select({ total: sql`COALESCE(SUM(${posOrders.total}), 0)`, n: sql`COUNT(*)` }).from(posOrders).where(and(...lunas, inArray(sql`UPPER(${posOrders.paymentMethod})`, pola), ...(tunai ? [] : [notExists(db.select({ x: sql`1` }).from(posPayments).where(eq(posPayments.orderId, posOrders.id)))])))
	]);
	return { total: Number(rinci.total) + Number(utama.total), n: Number(rinci.n) + Number(utama.n) };
}

/** @param {any} kondisiProduk */
export async function daftarProdukLengkap(kondisiProduk) {
	const rows = await db
		.select({ id: products.id, nama: products.nama, stok: products.stok, minStok: products.minStok, harga: products.hargaJual, beli: products.hargaBeli, jenis: products.jenis })
		.from(products)
		.where(and(kondisiProduk, isNull(products.deletedAt)))
		.orderBy(asc(products.nama))
		.limit(500);
	return rows.map((r) => ({ id: String(r.id), nama: String(r.nama || ''), stok: Number(r.stok || 0), minStok: Number(r.minStok || 0), harga: Number(r.harga || 0), beli: Number(r.beli || 0), jenis: String(r.jenis) }));
}
