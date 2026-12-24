/**
 * Laba per iklan: biaya dari akun iklan (atau catatan manual), pesanan lunas dari Analisis, modal dari pesanan aslinya.
 * Semua kueri menyaring unit_id.
 */
import { LUNAS, NILAI, biayaDalam, pastikanTabelAnalisis } from '$lib/server/analisisLanding';
import { todayStrWIB } from '$lib/server/dateUtils';
import { PLATFORM, bandingkan, jumlahkan, lengkapi, modalLengkap, platformDari, rasioModal } from '$lib/iklan/hitung.js';
import { namaSumber } from '$lib/landing/asal.js';
import { bagi } from '$lib/landing/analisis/hitung.js';
import { kueri, pastikanTabelIklan } from './tabel.js';

export const geser = (/** @type {string} */ t, /** @type {number} */ n) => new Date(Date.parse(`${t}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Modal per barang: varian dulu, lalu produknya. Barang tanpa harga beli dihitung sebagai "modal tidak diketahui", bukan nol. */
const M_TOKO = 'COALESCE(NULLIF(v.harga_beli, 0), NULLIF(d.harga_beli, 0), 0)';
const TOKO = `SELECT i.ecommerce_order_id id, SUM(i.total) tot, SUM(i.qty * ${M_TOKO}) hpp, SUM(CASE WHEN ${M_TOKO} > 0 THEN 0 ELSE i.total END) kosong
	FROM lp_pesanan q JOIN ecommerce_order_items i ON i.ecommerce_order_id = q.order_id LEFT JOIN products d ON d.id = i.product_id AND d.unit_id = q.unit_id LEFT JOIN product_variants v ON v.id = i.variant_id AND v.product_id = i.product_id
	WHERE q.unit_id = ? AND q.tanggal BETWEEN ? AND ? GROUP BY i.ecommerce_order_id`;
const M_KASIR = 'COALESCE(NULLIF(i.cost_total, 0), i.qty * NULLIF(d.harga_beli, 0), 0)';
const KASIR = `SELECT i.order_id id, SUM(i.total) tot, SUM(${M_KASIR}) hpp, SUM(CASE WHEN ${M_KASIR} > 0 THEN 0 ELSE i.total END) kosong
	FROM lp_pesanan q JOIN pos_order_items i ON i.order_id = q.pos_order_id LEFT JOIN products d ON d.id = i.product_id AND d.unit_id = q.unit_id
	WHERE q.unit_id = ? AND q.tanggal BETWEEN ? AND ? GROUP BY i.order_id`;
/** Pesanan LUNAS yang terkait iklan, dengan modalnya. @param {string} pilih @param {string} akhir */
const PESANAN_MODAL = (pilih, akhir) => `SELECT ${pilih}, COUNT(*) pesanan, SUM(x.nilai) omzet, SUM(x.hpp) hpp, SUM(x.kosong) omzetTanpaModal FROM (
	SELECT p.tanggal, p.sumber, p.media, p.kampanye, p.konten, ${NILAI} nilai, COALESCE(t.hpp, k.hpp, 0) hpp,
		CASE WHEN COALESCE(t.tot, k.tot, 0) > 0 THEN ${NILAI} * COALESCE(t.kosong, k.kosong) / COALESCE(t.tot, k.tot) ELSE ${NILAI} END kosong
	FROM lp_pesanan p LEFT JOIN ecommerce_orders o ON o.id = p.order_id LEFT JOIN pos_orders s ON s.id = p.pos_order_id LEFT JOIN (${TOKO}) t ON t.id = p.order_id LEFT JOIN (${KASIR}) k ON k.id = p.pos_order_id
	WHERE p.unit_id = ? AND p.tanggal BETWEEN ? AND ? AND (p.order_id IS NULL OR o.id IS NOT NULL) AND (p.pos_order_id IS NULL OR s.id IS NOT NULL) AND ${LUNAS}
) x ${akhir}`;
const ANGKA = ['pesanan', 'omzet', 'hpp', 'omzetTanpaModal', 'kunjungan', 'biaya', 'tayang', 'klik', 'konversi', 'nilai'];
const N = (/** @type {any} */ r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, ANGKA.includes(k) ? Number(v) || 0 : v]));

/** Rasio modal dan laba per pesanan usaha ini, dari penjualan nyata 90 hari terakhir. @param {number} unitId */
export async function kondisiUsaha(unitId) {
	await pastikanTabelAnalisis();
	const sampai = todayStrWIB(), v = [unitId, geser(sampai, -89), sampai];
	const [a] = (await kueri(PESANAN_MODAL("'x' x", ''), [...v, ...v, ...v])).map(N);
	let b = a;
	let dari = 'pesanan dari landing page';
	if (!a || a.pesanan < 5) {
		// Belum cukup pesanan terlacak: pakai semua pesanan toko online yang lunas
		const [s] = (await kueri(`SELECT COUNT(*) pesanan, SUM(z.nilai) omzet, SUM(z.hpp) hpp, SUM(z.kosong) omzetTanpaModal FROM (
			SELECT o.total_amount nilai, SUM(i.qty * ${M_TOKO}) hpp, o.total_amount * SUM(CASE WHEN ${M_TOKO} > 0 THEN 0 ELSE i.total END) / NULLIF(SUM(i.total), 0) kosong
			FROM ecommerce_orders o JOIN ecommerce_order_items i ON i.ecommerce_order_id = o.id LEFT JOIN products d ON d.id = i.product_id AND d.unit_id = o.unit_id LEFT JOIN product_variants v ON v.id = i.variant_id AND v.product_id = i.product_id
			WHERE o.unit_id = ? AND o.payment_status = 'PAID' AND o.created_at >= ? GROUP BY o.id, o.total_amount) z`, [unitId, v[1]])).map(N);
		if (s && s.pesanan > (a?.pesanan || 0)) { b = s; dari = 'semua pesanan toko online'; }
	}
	const rasio = b?.pesanan ? rasioModal(/** @type {any} */ (b)) : null, m = b?.pesanan ? modalLengkap(/** @type {any} */ (b), rasio) : null;
	return { rasio, pesanan: b?.pesanan || 0, nilaiPesanan: b?.pesanan ? b.omzet / b.pesanan : null, labaPerPesanan: b?.pesanan && m?.lengkap ? (b.omzet - m.modal) / b.pesanan : null, dari };
}

/** Catatan biaya manual yang sudah diwakili data akun iklan tidak dihitung dua kali. @param {any[]} manual @param {any[]} kampanye kampanye akun iklan yang berbiaya pada periode ini */
export function saringManual(manual, kampanye) {
	const ada = new Map();
	for (const k of kampanye) { const s = ada.get(k.platform) || new Set(['']); s.add(k.utm); s.add(k.luar_id); ada.set(k.platform, s); }
	return { pakai: manual.filter((b) => !ada.get(platformDari(b.sumber))?.has(b.kampanye)), abai: manual.filter((b) => ada.get(platformDari(b.sumber))?.has(b.kampanye)) };
}
/** Biaya dari akun iklan dalam bentuk catatan biaya, untuk halaman Analisis. @param {number} unitId @param {string} dari @param {string} sampai */
export async function biayaAkun(unitId, dari, sampai) {
	try { await pastikanTabelIklan(); } catch { return []; }
	return (await kueri('SELECT c.platform, c.luar_id, c.utm, h.tanggal, h.biaya FROM ads_harian h JOIN ads_kampanye c ON c.id = h.kampanye_id WHERE h.unit_id = ? AND h.tanggal BETWEEN ? AND ? AND h.biaya > 0', [unitId, dari, sampai])).map((/** @type {any} */ h) => ({ ...h, sumber: PLATFORM[/** @type {'meta'} */ (h.platform)]?.sumber[0] || h.platform, kampanye: h.utm, mulai: String(h.tanggal), sampai: String(h.tanggal) }));
}

/**
 * @param {number} unitId @param {{ dari: string, sampai: string }} r
 */
export async function labaIklan(unitId, r) {
	await Promise.all([pastikanTabelIklan(), pastikanTabelAnalisis()]);
	const v = [unitId, r.dari, r.sampai];
	const [kampanye, harianBiaya, kunjungan, pesanan, harianLaba, manualSemua, usaha] = await Promise.all([
		kueri(`SELECT c.id, c.platform, c.luar_id, c.nama, c.status, c.status_asli, c.anggaran, c.anggaran_di, c.anggaran_ref, c.utm, c.produk_id, c.dijeda_oleh, k.status koneksi,
			COALESCE(SUM(h.biaya), 0) biaya, COALESCE(SUM(h.tayang), 0) tayang, COALESCE(SUM(h.klik), 0) klik, COALESCE(SUM(h.konversi), 0) konversi, COALESCE(SUM(h.nilai), 0) nilai
			FROM ads_kampanye c JOIN ads_koneksi k ON k.id = c.koneksi_id LEFT JOIN ads_harian h ON h.kampanye_id = c.id AND h.tanggal BETWEEN ? AND ? WHERE c.unit_id = ? AND c.status <> 'HILANG' OR (c.unit_id = ? AND h.biaya > 0) GROUP BY c.id LIMIT 1000`, [r.dari, r.sampai, unitId, unitId]),
		kueri('SELECT tanggal, SUM(biaya) biaya FROM ads_harian WHERE unit_id = ? AND tanggal BETWEEN ? AND ? GROUP BY tanggal', v),
		kueri("SELECT sumber, kampanye, konten, COUNT(*) kunjungan FROM lp_kunjungan WHERE unit_id = ? AND tanggal BETWEEN ? AND ? AND media = 'iklan' GROUP BY sumber, kampanye, konten LIMIT 3000", v),
		kueri(PESANAN_MODAL('x.sumber, x.kampanye, x.konten', "WHERE x.media = 'iklan' GROUP BY x.sumber, x.kampanye, x.konten LIMIT 3000"), [...v, ...v, ...v]),
		kueri(PESANAN_MODAL('x.tanggal', "WHERE x.media = 'iklan' GROUP BY x.tanggal"), [...v, ...v, ...v]),
		kueri('SELECT id, sumber, kampanye, mulai, sampai, biaya FROM lp_biaya WHERE unit_id = ? AND sampai >= ? AND mulai <= ?', v),
		kondisiUsaha(unitId)
	]);
	const platformnya = kampanye.map(N), berbiaya = platformnya.filter((/** @type {any} */ k) => k.biaya > 0);
	const manual = saringManual(manualSemua, berbiaya);

	/** @type {Map<string, any>} */ const baris = new Map();
	const kosong = () => ({ biaya: 0, tayang: 0, klik: 0, kunjungan: 0, pesanan: 0, omzet: 0, hpp: 0, omzetTanpaModal: 0, versi: new Map() });
	for (const c of platformnya) baris.set(`a${c.id}`, { ...kosong(), kunci: `a${c.id}`, id: c.id, nama: c.nama, platform: c.platform, status: c.status, statusAsli: c.status_asli, anggaran: c.anggaran == null ? null : Number(c.anggaran), anggaranDi: c.anggaran_di, bisaAnggaran: Boolean(c.anggaran_ref) && c.koneksi === 'AKTIF', bisaKendali: c.koneksi === 'AKTIF', utm: c.utm, produkId: c.produk_id, dijedaOleh: c.dijeda_oleh, luarId: c.luar_id, biaya: c.biaya, tayang: c.tayang, klik: c.klik, konversi: c.konversi, nilaiPlatform: c.nilai });
	// Kode promo → kampanye. Kode yang dipakai dua kampanye tidak bisa dibagi dengan jujur, jadi ditandai
	/** @type {Map<string, any[]>} */ const peta = new Map();
	for (const b of baris.values()) for (const k of new Set([b.utm, b.luarId])) if (k) peta.set(`${b.platform}\u0001${k}`, [...(peta.get(`${b.platform}\u0001${k}`) || []), b]);
	const tujuan = (/** @type {{ sumber: string, kampanye: string }} */ x) => {
		const p = platformDari(x.sumber);
		let calon = x.kampanye && p ? peta.get(`${p}\u0001${x.kampanye}`) || [] : [];
		if (calon.length > 1) { const jalan = calon.filter((b) => b.biaya > 0); if (jalan.length === 1) calon = jalan; }
		if (calon.length === 1) return calon[0];
		for (const b of calon) b.ganda = true;
		const kunci = `m${p || x.sumber}\u0001${x.kampanye}`;
		if (!baris.has(kunci)) baris.set(kunci, { ...kosong(), kunci, id: null, nama: x.kampanye || `${p ? PLATFORM[p].nama : namaSumber(x.sumber)} tanpa nama promo`, platform: p || x.sumber, status: null, anggaran: null, bisaAnggaran: false, bisaKendali: false, utm: x.kampanye, manual: true });
		return baris.get(kunci);
	};
	for (const b of manual.pakai) tujuan(b).biaya += biayaDalam({ ...b, mulai: String(b.mulai), sampai: String(b.sampai) }, r.dari, r.sampai);
	const versi = (/** @type {any} */ b, /** @type {string} */ k) => { if (!b.versi.has(k)) b.versi.set(k, { nama: k, kunjungan: 0, pesanan: 0, omzet: 0 }); return b.versi.get(k); };
	for (const x of kunjungan.map(N)) { const b = tujuan(x); b.kunjungan += x.kunjungan; if (x.konten) versi(b, x.konten).kunjungan += x.kunjungan; }
	for (const x of pesanan.map(N)) { const b = tujuan(x); for (const k of ['pesanan', 'omzet', 'hpp', 'omzetTanpaModal']) b[k] += x[k]; if (x.konten) { const w = versi(b, x.konten); w.pesanan += x.pesanan; w.omzet += x.omzet; } }

	const hasil = [...baris.values()].map((b) => {
		const w = [...b.versi.values()].sort((x, y) => (bagi(y.pesanan, y.kunjungan) || 0) - (bagi(x.pesanan, x.kunjungan) || 0));
		return lengkapi({ ...b, tanpaBiaya: b.manual && b.biaya <= 0, versi: w, banding: w.length >= 2 ? bandingkan(w[0], w[1]) : null }, usaha);
	}).sort((a, b) => b.biaya - a.biaya || b.omzet - a.omzet);

	const total = lengkapi(jumlahkan(hasil), usaha);
	const peruntukan = new Map(harianLaba.map(N).map((/** @type {any} */ h) => [String(h.tanggal), h])), biayaHari = new Map(harianBiaya.map(N).map((/** @type {any} */ h) => [String(h.tanggal), h.biaya]));
	const harian = [];
	for (let t = r.dari; t <= r.sampai; t = geser(t, 1)) {
		const h = peruntukan.get(t), biaya = (biayaHari.get(t) || 0) + manual.pakai.reduce((n, b) => n + biayaDalam({ ...b, mulai: String(b.mulai), sampai: String(b.sampai) }, t, t), 0);
		harian.push({ tanggal: t, biaya, omzet: h?.omzet || 0, laba: h ? h.omzet - modalLengkap(h, usaha.rasio).modal : 0 });
	}
	return { baris: hasil, total, harian, usaha, manualAbai: manual.abai.length };
}

/**
 * Produk yang paling layak diiklankan, dari penjualan nyata 30 hari terakhir. Tanpa skor rahasia: urutannya laba kotor yang
 * dihasilkan produk itu, dan yang stoknya tidak cukup untuk dua minggu disisihkan.
 * @param {number} unitId
 */
export async function produkLayak(unitId) {
	const dari = geser(todayStrWIB(), -29);
	const jual = await kueri(`SELECT z.product_id id, SUM(z.qty) qty, SUM(z.total) omzet FROM (
			SELECT i.product_id, i.qty, i.total FROM pos_order_items i JOIN pos_orders o ON o.id = i.order_id WHERE o.unit_id = ? AND o.status = 'PAID' AND o.created_at >= ? AND i.product_id IS NOT NULL
			UNION ALL SELECT i.product_id, i.qty, i.total FROM ecommerce_order_items i JOIN ecommerce_orders o ON o.id = i.ecommerce_order_id WHERE o.unit_id = ? AND o.payment_status = 'PAID' AND o.created_at >= ? AND i.product_id IS NOT NULL
		) z GROUP BY z.product_id ORDER BY omzet DESC LIMIT 200`, [unitId, dari, unitId, dari]);
	if (!jual.length) return [];
	const produk = await kueri("SELECT id, nama, foto, harga_beli beli, harga_jual jual, stok FROM products WHERE unit_id = ? AND id IN (?) AND status = 'active' AND jenis = 'BARANG_JADI' AND deleted_at IS NULL", [unitId, jual.map((/** @type {any} */ j) => j.id)]);
	return produk.flatMap((/** @type {any} */ p) => {
		const j = jual.find((/** @type {any} */ x) => String(x.id) === String(p.id)), qty = Number(j.qty), beli = Number(p.beli), hargaRata = Number(j.omzet) / qty, untung = hargaRata - beli, stok = Number(p.stok) || 0;
		if (!(qty > 0) || beli <= 0 || untung <= 0) return [];
		return [{ id: String(p.id), nama: p.nama, foto: /^(https:\/\/|\/)/.test(p.foto || '') ? p.foto : '', terjual: qty, untung, labaKotor: untung * qty, margin: untung / hargaRata, stok, cukupHari: Math.floor(stok / (qty / 30)) }];
	}).sort((/** @type {any} */ a, /** @type {any} */ b) => Number(b.cukupHari >= 14) - Number(a.cukupHari >= 14) || b.labaKotor - a.labaKotor).slice(0, 6);
}
