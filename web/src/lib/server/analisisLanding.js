/**
 * Analisis landing page: siapa datang dari mana, menekan apa, dan mana yang jadi pesanan.
 *
 * Yang disimpan per kunjungan hanya asal, jenis perangkat, dan perilaku. TIDAK disimpan: nama, alamat IP, user agent, atau
 * alamat lengkap perujuk. Kunci kunjungan dibuat acak di browser pengunjung dan tidak dikaitkan dengan orangnya.
 *
 * Tabel dibuat otomatis saat pertama dipakai (pola yang sama dengan telemetri). Pencatatan tidak pernah menggagalkan halaman,
 * formulir, atau checkout: galatnya dicatat lalu diabaikan.
 */
import { pool } from '$lib/server/drizzle';
import { log } from '$lib/server/logger';
import { nowSqlWIB, todayStrWIB } from '$lib/server/dateUtils';
import { LandingError, dokEditor, dokTerbit } from '$lib/server/landingPage';
import { semuaElemen } from '$lib/landing/model.js';
import { teksPolos } from '$lib/landing/alat.js';
import { POLA_KUNCI, SUMBER_BIAYA, TEMPAT_IKLAN, asalKunjungan, rapiKode, rapiKunci } from '$lib/landing/asal.js';

export const DDL = [
	`CREATE TABLE IF NOT EXISTS lp_kunjungan (
		id BIGINT AUTO_INCREMENT PRIMARY KEY,
		unit_id INT NOT NULL,
		landing_page_id INT NOT NULL,
		kunci CHAR(20) NOT NULL,
		kode CHAR(6) NOT NULL,
		waktu DATETIME NOT NULL,
		tanggal DATE NOT NULL,
		sumber VARCHAR(40) NOT NULL,
		media VARCHAR(12) NOT NULL,
		kampanye VARCHAR(80) NOT NULL DEFAULT '',
		konten VARCHAR(80) NOT NULL DEFAULT '',
		perujuk VARCHAR(80) NOT NULL DEFAULT '',
		perangkat VARCHAR(8) NOT NULL,
		baru TINYINT NOT NULL DEFAULT 1,
		gulir TINYINT UNSIGNED NOT NULL DEFAULT 0,
		detik SMALLINT UNSIGNED NOT NULL DEFAULT 0,
		klik_wa SMALLINT UNSIGNED NOT NULL DEFAULT 0,
		klik_toko SMALLINT UNSIGNED NOT NULL DEFAULT 0,
		klik_lain SMALLINT UNSIGNED NOT NULL DEFAULT 0,
		kontak SMALLINT UNSIGNED NOT NULL DEFAULT 0,
		kirim INT UNSIGNED NOT NULL DEFAULT 1,
		UNIQUE KEY uq_lpk_kunci (landing_page_id, kunci),
		KEY idx_lpk_unit_tanggal (unit_id, tanggal),
		KEY idx_lpk_unit_kode (unit_id, kode),
		KEY idx_lpk_tanggal (tanggal),
		CONSTRAINT fk_lpk_unit FOREIGN KEY (unit_id) REFERENCES unit_bisnis(id) ON DELETE CASCADE
	)`,
	`CREATE TABLE IF NOT EXISTS lp_klik (
		landing_page_id INT NOT NULL,
		tanggal DATE NOT NULL,
		elemen VARCHAR(40) NOT NULL,
		rinci VARCHAR(50) NOT NULL DEFAULT '',
		unit_id INT NOT NULL,
		jumlah INT UNSIGNED NOT NULL DEFAULT 0,
		PRIMARY KEY (landing_page_id, tanggal, elemen, rinci),
		KEY idx_lpkl_unit_tanggal (unit_id, tanggal),
		CONSTRAINT fk_lpkl_unit FOREIGN KEY (unit_id) REFERENCES unit_bisnis(id) ON DELETE CASCADE
	)`,
	`CREATE TABLE IF NOT EXISTS lp_pesanan (
		id BIGINT AUTO_INCREMENT PRIMARY KEY,
		unit_id INT NOT NULL,
		landing_page_id INT NOT NULL,
		kunjungan_id BIGINT NULL,
		jenis VARCHAR(4) NOT NULL,
		order_id INT NULL,
		pos_order_id INT NULL,
		nominal DECIMAL(15,2) NULL,
		catatan VARCHAR(120) NOT NULL DEFAULT '',
		tanggal DATE NOT NULL,
		waktu DATETIME NOT NULL,
		sumber VARCHAR(40) NOT NULL,
		media VARCHAR(12) NOT NULL,
		kampanye VARCHAR(80) NOT NULL DEFAULT '',
		konten VARCHAR(80) NOT NULL DEFAULT '',
		UNIQUE KEY uq_lpp_order (order_id),
		UNIQUE KEY uq_lpp_pos (pos_order_id),
		KEY idx_lpp_unit_tanggal (unit_id, tanggal),
		KEY idx_lpp_kunjungan (kunjungan_id),
		CONSTRAINT fk_lpp_unit FOREIGN KEY (unit_id) REFERENCES unit_bisnis(id) ON DELETE CASCADE,
		CONSTRAINT fk_lpp_order FOREIGN KEY (order_id) REFERENCES ecommerce_orders(id) ON DELETE CASCADE,
		CONSTRAINT fk_lpp_pos FOREIGN KEY (pos_order_id) REFERENCES pos_orders(id) ON DELETE CASCADE
	)`,
	`CREATE TABLE IF NOT EXISTS lp_biaya (
		id INT AUTO_INCREMENT PRIMARY KEY,
		unit_id INT NOT NULL,
		sumber VARCHAR(40) NOT NULL,
		kampanye VARCHAR(80) NOT NULL DEFAULT '',
		mulai DATE NOT NULL,
		sampai DATE NOT NULL,
		biaya DECIMAL(15,2) NOT NULL,
		dibuat DATETIME NOT NULL,
		KEY idx_lpb_unit (unit_id, mulai, sampai),
		CONSTRAINT fk_lpb_unit FOREIGN KEY (unit_id) REFERENCES unit_bisnis(id) ON DELETE CASCADE
	)`,
	`CREATE TABLE IF NOT EXISTS lp_tautan (
		id INT AUTO_INCREMENT PRIMARY KEY,
		unit_id INT NOT NULL,
		landing_page_id INT NOT NULL,
		sumber VARCHAR(40) NOT NULL,
		media VARCHAR(12) NOT NULL,
		kampanye VARCHAR(80) NOT NULL,
		konten VARCHAR(80) NOT NULL DEFAULT '',
		dibuat DATETIME NOT NULL,
		UNIQUE KEY uq_lpt (landing_page_id, sumber, media, kampanye, konten),
		KEY idx_lpt_unit (unit_id),
		CONSTRAINT fk_lpt_unit FOREIGN KEY (unit_id) REFERENCES unit_bisnis(id) ON DELETE CASCADE,
		CONSTRAINT fk_lpt_halaman FOREIGN KEY (landing_page_id) REFERENCES landing_pages(id) ON DELETE CASCADE
	)`
];
/** Data kunjungan disimpan 13 bulan: cukup untuk membandingkan Lebaran tahun ini dan tahun lalu. */
const SIMPAN_HARI = 400;

/** @type {Promise<void> | null} */
let siap = null;
/** Pastikan tabelnya ada, sekali per instans. */
export function pastikanTabelAnalisis() {
	siap ??= (async () => {
		// Pratinjau branch bisa memakai database asli: jangan membuat tabel sebelum fiturnya benar-benar dirilis
		if (process.env.VERCEL_ENV === 'preview') {
			const [b] = /** @type {any} */ (await pool.query("SELECT COUNT(*) n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('lp_kunjungan','lp_klik','lp_pesanan','lp_biaya','lp_tautan')"));
			if (Number(b[0].n) < DDL.length) throw new LandingError('Analisis aktif setelah versi ini dirilis.', 503);
			return;
		}
		for (const q of DDL) {
			// Bila database tidak menerima kunci asing, tabelnya tetap dibuat tanpa itu: semua kueri di sini sudah menyaring unit_id sendiri
			try { await pool.query(q); } catch (e) { log.api.error({ err: e }, '[Analisis] Tabel dibuat tanpa kunci asing'); await pool.query(q.replace(/,\s*CONSTRAINT[^\n]*/g, '')); }
		}
	})().catch((e) => { siap = null; throw e; });
	return siap;
}
/** @param {string} sql @param {any[]} [nilai] @returns {Promise<any>} */
const kueri = async (sql, nilai = []) => (await pool.query(sql, nilai))[0];

const angka = (/** @type {unknown} */ v, /** @type {number} */ maks) => Math.max(0, Math.min(maks, Math.round(Number(v)) || 0));
const ROBOT = /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|headless|preview|lighthouse|pagespeed|monitor|curl|wget|python|axios|node-fetch|okhttp|go-http|java\/|phantom|selenium|puppeteer|playwright/i;
/** @param {string | null} ua @returns {'hp' | 'tablet' | 'komputer' | null} null = robot */
export function jenisPerangkat(ua) {
	if (!ua || ua.length < 20 || ROBOT.test(ua)) return null;
	if (/ipad|tablet|playbook|silk|android(?!.*mobile)/i.test(ua)) return 'tablet';
	return /mobi|iphone|ipod|android/i.test(ua) ? 'hp' : 'komputer';
}

/**
 * Satu kabar dari browser pengunjung: kabar masuk (m = 1) membuat baris kunjungan, kabar berikutnya hanya memperbaruinya.
 * Kabar yang kuncinya tidak dikenal dibuang, jadi klik tidak bisa dikarang tanpa kunjungan.
 * @param {{ id: number, unitId: number }} halaman @param {any} b isi kabar @param {{ ua: string | null, host: string }} o
 * @returns {Promise<'baru' | 'lanjut' | null>} null = tidak dicatat
 */
export async function catatKabar(halaman, b, { ua, host }) {
	const perangkat = jenisPerangkat(ua), kunci = String(b?.k ?? '');
	if (!perangkat || !POLA_KUNCI.test(kunci)) return null;
	await pastikanTabelAnalisis();
	const waktu = nowSqlWIB(), tanggal = waktu.slice(0, 10), gulir = angka(b.g, 100), detik = angka(b.d, 3600);
	if (b.m === 1) {
		const a = asalKunjungan(b.a && typeof b.a === 'object' ? b.a : {}, host);
		const h = await kueri(
			`INSERT IGNORE INTO lp_kunjungan (unit_id, landing_page_id, kunci, kode, waktu, tanggal, sumber, media, kampanye, konten, perujuk, perangkat, baru, gulir, detik) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
			[halaman.unitId, halaman.id, kunci, kunci.slice(0, 6), waktu, tanggal, a.sumber, a.media, a.kampanye, a.konten, a.perujuk, perangkat, b.b === 0 ? 0 : 1, gulir, detik]
		);
		if (Math.random() < 0.002) await kueri('DELETE FROM lp_kunjungan WHERE tanggal < DATE_SUB(?, INTERVAL ? DAY) LIMIT 5000', [tanggal, SIMPAN_HARI]).catch(() => {});
		return h.affectedRows ? 'baru' : null;
	}
	const klik = await klikSah(halaman, b.c);
	const n = (/** @type {string} */ j) => klik.filter((c) => c.j === j).length;
	const h = await kueri(
		`UPDATE lp_kunjungan SET gulir = GREATEST(gulir, ?), detik = GREATEST(detik, ?), klik_wa = klik_wa + ?, klik_toko = klik_toko + ?, klik_lain = klik_lain + ?, kirim = kirim + 1 WHERE landing_page_id = ? AND kunci = ? AND kirim < 200`,
		[gulir, detik, n('wa'), n('toko'), n('lain'), halaman.id, kunci]
	);
	if (!h.affectedRows) return null;
	for (const c of klik) await kueri('INSERT INTO lp_klik (landing_page_id, tanggal, elemen, rinci, unit_id, jumlah) VALUES (?,?,?,?,?,1) ON DUPLICATE KEY UPDATE jumlah = jumlah + 1', [halaman.id, tanggal, c.e, c.r, halaman.unitId]);
	return 'lanjut';
}
/** Tombol yang benar-benar ada di halaman, dan produk yang benar-benar milik unit. @param {{ id: number, unitId: number }} halaman @param {any} kiriman @returns {Promise<{ e: string, r: string, j: string }[]>} */
async function klikSah(halaman, kiriman) {
	if (!Array.isArray(kiriman) || !kiriman.length) return [];
	const [isi] = await kueri('SELECT content_json contentJson FROM landing_pages WHERE id = ?', [halaman.id]);
	const ada = new Map(semuaElemen(dokTerbit(isi || {})).map((e) => [e.id, e.jenis]));
	const klik = kiriman.slice(0, 5).map((c) => ({ e: String(c?.e ?? ''), r: String(c?.r ?? '').slice(0, 50), j: String(c?.j ?? '') })).filter((c) => (c.e === 'wa-mengambang' || ada.has(c.e)) && ['wa', 'toko', 'lain'].includes(c.j));
	const produk = [...new Set(klik.filter((c) => ada.get(c.e) === 'produk' && c.r).map((c) => c.r))];
	const milik = new Set(produk.length ? (await kueri('SELECT id FROM products WHERE unit_id = ? AND id IN (?)', [halaman.unitId, produk])).map((/** @type {any} */ p) => String(p.id)) : []);
	return klik.map((c) => ({ ...c, r: milik.has(c.r) ? c.r : '' }));
}

/** Formulir terkirim → kunjungannya jadi kontak. @param {number} halamanId @param {unknown} kunci */
export async function tandaiKontak(halamanId, kunci) {
	if (!POLA_KUNCI.test(String(kunci ?? ''))) return;
	try { await pastikanTabelAnalisis(); await kueri('UPDATE lp_kunjungan SET kontak = LEAST(kontak + 1, 1000) WHERE landing_page_id = ? AND kunci = ?', [halamanId, String(kunci)]); } catch (err) { log.api.error({ err }, '[Analisis] Kontak tidak tertandai'); }
}

/**
 * Pesanan toko → kunjungan landing page yang membawanya. Dipanggil SETELAH pesanan tersimpan; tidak pernah menggagalkan checkout.
 * @param {number} unitId unit pemilik toko @param {number} orderId @param {unknown} lacak "idHalaman.KUNCI" dari browser pembeli
 */
export async function kaitkanPesanan(unitId, orderId, lacak) {
	const m = String(lacak ?? '').match(/^(\d{1,10})\.([2-9A-HJKMNP-Z]{20})$/);
	if (!m) return false;
	try {
		await pastikanTabelAnalisis();
		// unit_id ikut disyaratkan: kunjungan halaman usaha lain tidak bisa ditempelkan ke pesanan ini
		const [k] = await kueri('SELECT id, landing_page_id p, sumber, media, kampanye, konten FROM lp_kunjungan WHERE landing_page_id = ? AND kunci = ? AND unit_id = ? AND waktu >= DATE_SUB(?, INTERVAL 30 DAY)', [Number(m[1]), m[2], unitId, nowSqlWIB()]);
		if (!k) return false;
		await kueri("INSERT IGNORE INTO lp_pesanan (unit_id, landing_page_id, kunjungan_id, jenis, order_id, tanggal, waktu, sumber, media, kampanye, konten) VALUES (?,?,?,'TOKO',?,?,?,?,?,?,?)", [unitId, k.p, k.id, orderId, todayStrWIB(), nowSqlWIB(), k.sumber, k.media, k.kampanye, k.konten]);
		return true;
	} catch (err) { log.api.error({ err }, '[Analisis] Pesanan tidak terkait'); return false; }
}

// ── Laporan ─────────────────────────────────────────────────────────────────

const HARI = 86400000;
const tgl = (/** @type {number} */ t) => new Date(t).toISOString().slice(0, 10);
const utc = (/** @type {string} */ s) => Date.parse(`${s}T00:00:00Z`);
export const tanggalSah = (/** @type {unknown} */ v) => { const s = String(v ?? ''); return /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(utc(s)) && tgl(utc(s)) === s ? s : ''; };

/** Rentang dari alamat halaman; paling lama 13 bulan. @param {URLSearchParams} q @param {string} [hariIni] */
export function bacaRentang(q, hariIni = todayStrWIB()) {
	const a = tanggalSah(q.get('dari')), b = tanggalSah(q.get('sampai'));
	if (a && b) {
		let [dari, sampai] = a <= b ? [a, b] : [b, a];
		if (sampai > hariIni) sampai = hariIni;
		if (dari > sampai) dari = sampai;
		if (utc(sampai) - utc(dari) > (SIMPAN_HARI - 1) * HARI) dari = tgl(utc(sampai) - (SIMPAN_HARI - 1) * HARI);
		return { dari, sampai, hari: Math.round((utc(sampai) - utc(dari)) / HARI) + 1, pilihan: 'sendiri' };
	}
	const hari = [1, 7, 30, 90].includes(Number(q.get('hari'))) ? Number(q.get('hari')) : 30;
	return { dari: tgl(utc(hariIni) - (hari - 1) * HARI), sampai: hariIni, hari, pilihan: String(hari) };
}

/** Pesanan yang terkait, dengan nilai dan status TERKINI dari pesanan aslinya: refund atau batal langsung ikut berubah. */
export const PESANAN = `FROM lp_pesanan p LEFT JOIN ecommerce_orders o ON o.id = p.order_id LEFT JOIN pos_orders s ON s.id = p.pos_order_id WHERE p.unit_id = ? AND p.tanggal BETWEEN ? AND ? AND (p.order_id IS NULL OR o.id IS NOT NULL) AND (p.pos_order_id IS NULL OR s.id IS NOT NULL)`;
export const LUNAS = `(CASE WHEN p.order_id IS NOT NULL THEN o.payment_status = 'PAID' WHEN p.pos_order_id IS NOT NULL THEN s.status = 'PAID' ELSE 1 END)`;
export const NILAI = `(CASE WHEN p.order_id IS NOT NULL THEN o.total_amount WHEN p.pos_order_id IS NOT NULL THEN s.total ELSE p.nominal END)`;

/** Bagian biaya yang jatuh di dalam rentang; biaya dibagi rata per hari. @param {any} b @param {string} dari @param {string} sampai */
export function biayaDalam(b, dari, sampai) {
	const m = utc(b.mulai), s = utc(b.sampai), a = Math.max(m, utc(dari)), z = Math.min(s, utc(sampai));
	return z < a ? 0 : (Number(b.biaya) * ((z - a) / HARI + 1)) / ((s - m) / HARI + 1);
}
/** Angka dari MySQL datang sebagai teks; nama promo yang kebetulan berupa angka tetap teks. @type {(o: any) => any} */
const N = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) && !['kampanye', 'konten', 'kode', 'elemen', 'rinci', 'sumber'].includes(k) ? Number(v) : v ?? 0]));

/**
 * Semua angka dashboard untuk satu unit.
 * @param {number} unitId @param {{ dari: string, sampai: string, hari: number }} r @param {{ halaman?: number | null, daftarHalaman: any[] }} o
 */
export async function laporan(unitId, r, { halaman = null, daftarHalaman }) {
	await pastikanTabelAnalisis();
	const H = halaman ? ' AND landing_page_id = ?' : '', HP = halaman ? ' AND p.landing_page_id = ?' : '';
	const nilai = (/** @type {string} */ a, /** @type {string} */ b) => [unitId, a, b, ...(halaman ? [halaman] : [])];
	const kini = nilai(r.dari, r.sampai), lalu = nilai(tgl(utc(r.dari) - r.hari * HARI), tgl(utc(r.dari) - HARI));
	// Hari ini belum selesai: periode sebelumnya juga dihitung hanya sampai jam yang sama, supaya tidak selalu tampak turun
	const jamIni = nowSqlWIB().slice(11), potong = r.sampai === todayStrWIB() ? ` AND NOT (tanggal = '${lalu[2]}' AND TIME(waktu) > '${jamIni}')` : '';
	const DARI = `FROM lp_kunjungan WHERE unit_id = ? AND tanggal BETWEEN ? AND ?${H}`;
	const JML = `COUNT(*) kunjungan, SUM(klik_wa + klik_toko + klik_lain > 0) klik, SUM(kontak) kontak`;
	const PSN = `COUNT(*) pesanan, COALESCE(SUM(${LUNAS}), 0) dibayar, COALESCE(SUM(CASE WHEN ${LUNAS} THEN ${NILAI} ELSE 0 END), 0) omzet`;
	/** Balik modal hanya memakai omzet dari iklan, bukan omzet seluruh halaman */
	const IKLAN = `COALESCE(SUM(p.media = 'iklan' AND ${LUNAS}), 0) dibayarIklan, COALESCE(SUM(CASE WHEN p.media = 'iklan' AND ${LUNAS} THEN ${NILAI} ELSE 0 END), 0) omzetIklan`;
	const ringkas = (/** @type {any[]} */ v, akhir = '') => kueri(`SELECT ${JML}, SUM(klik_wa + klik_toko + klik_lain > 0 OR kontak > 0) tertarik, SUM(baru) baru, COALESCE(AVG(detik), 0) detik, SUM(gulir >= 25) g25, SUM(gulir >= 50) g50, SUM(gulir >= 75) g75, SUM(gulir >= 95) g100, SUM(klik_wa > 0) wa, SUM(klik_toko > 0) toko ${DARI}${akhir}`, v);
	const uang = (/** @type {any[]} */ v, akhir = '') => kueri(`SELECT ${PSN}, ${IKLAN} ${PESANAN}${HP}${akhir}`, v);

	const [a1, a2, b1, b2, asalK] = await Promise.all([ringkas(kini), ringkas(lalu, potong), uang(kini), uang(lalu, potong.replace('tanggal', 'p.tanggal').replace('waktu', 'p.waktu')),
		kueri(`SELECT sumber, media, kampanye, konten, ${JML} ${DARI} GROUP BY sumber, media, kampanye, konten ORDER BY kunjungan DESC LIMIT 1000`, kini)]);
	const [asalP, hariK, hariP, jam, alat] = await Promise.all([
		kueri(`SELECT p.sumber, p.media, p.kampanye, p.konten, ${PSN} ${PESANAN}${HP} GROUP BY p.sumber, p.media, p.kampanye, p.konten LIMIT 1000`, kini),
		kueri(`SELECT tanggal, COUNT(*) kunjungan ${DARI} GROUP BY tanggal`, kini),
		kueri(`SELECT p.tanggal, ${PSN} ${PESANAN}${HP} GROUP BY p.tanggal`, kini),
		kueri(`SELECT HOUR(waktu) jam, COUNT(*) n ${DARI} GROUP BY HOUR(waktu)`, kini),
		kueri(`SELECT perangkat, ${JML} ${DARI} GROUP BY perangkat`, kini)
	]);
	const [klik, hlmK, hlmP, biayaManual, pertama] = await Promise.all([
		kueri(`SELECT landing_page_id p, elemen, rinci, SUM(jumlah) n FROM lp_klik WHERE unit_id = ? AND tanggal BETWEEN ? AND ?${H} GROUP BY landing_page_id, elemen, rinci ORDER BY n DESC LIMIT 60`, kini),
		kueri(`SELECT landing_page_id p, ${JML} ${DARI} GROUP BY landing_page_id`, kini),
		kueri(`SELECT p.landing_page_id p, ${PSN} ${PESANAN}${HP} GROUP BY p.landing_page_id`, kini),
		kueri('SELECT id, sumber, kampanye, mulai, sampai, biaya FROM lp_biaya WHERE unit_id = ? AND sampai >= ? AND mulai <= ?', [unitId, lalu[1], r.sampai]),
		kueri('SELECT MIN(tanggal) t FROM lp_kunjungan WHERE unit_id = ?', [unitId])
	]);

	// Biaya dari akun iklan yang terhubung ikut dihitung; catatan manual untuk iklan yang sama tidak dijumlahkan dua kali
	const { biayaAkun, saringManual } = await import('./iklan/laba.js'), akun = halaman ? [] : await biayaAkun(unitId, String(lalu[1]), r.sampai), biaya = [...saringManual(biayaManual, akun).pakai, ...akun];
	// Biaya iklan berlaku untuk semua halaman, jadi tidak ditampilkan saat disaring per halaman
	const pakaiBiaya = !halaman, total = (/** @type {string} */ x, /** @type {string} */ y) => (pakaiBiaya ? biaya.reduce((/** @type {number} */ n, /** @type {any} */ b) => n + biayaDalam(b, x, y), 0) : 0);
	/** @type {(a: any, b: any, c: number) => any} */
	const gabung = (a, b, c) => ({ ...N(a), ...N(b), biaya: c });

	/** @type {Map<string, any>} */
	const asal = new Map();
	const wadah = (/** @type {any} */ x) => {
		const k = [x.sumber, x.media, x.kampanye, x.konten].join('\u0001');
		if (!asal.has(k)) asal.set(k, { sumber: x.sumber, media: x.media, kampanye: x.kampanye, konten: x.konten, kunjungan: 0, klik: 0, kontak: 0, pesanan: 0, dibayar: 0, omzet: 0, biaya: 0 });
		return asal.get(k);
	};
	for (const x of [...asalK, ...asalP]) { const w = wadah(x), y = /** @type {any} */ (N(x)); for (const k of ['kunjungan', 'klik', 'kontak', 'pesanan', 'dibayar', 'omzet']) w[k] += y[k] || 0; }
	if (pakaiBiaya) for (const b of biaya) { const n = biayaDalam(b, r.dari, r.sampai); if (n > 0) wadah({ sumber: b.sumber, media: 'iklan', kampanye: b.kampanye, konten: '' }).biaya += n; }

	// Kombinasi asal dibatasi 1000 baris; sisanya digabung supaya jumlahnya tetap sama dengan ringkasan
	if (asalK.length >= 1000) { const w = wadah({ sumber: 'lainnya', media: 'lain', kampanye: '', konten: '' }), t = /** @type {any} */ (N(a1[0])); for (const k of ['kunjungan', 'klik', 'kontak']) w[k] += Math.max(0, t[k] - asalK.reduce((/** @type {number} */ n, /** @type {any} */ x) => n + Number(x[k]), 0)); }

	const pk = new Map(hariK.map((/** @type {any} */ x) => [String(x.tanggal), Number(x.kunjungan)])), pp = new Map(hariP.map((/** @type {any} */ x) => [String(x.tanggal), N(x)]));
	const harian = Array.from({ length: r.hari }, (_, i) => { const t = tgl(utc(r.dari) + i * HARI), p = /** @type {any} */ (pp.get(t)); return { tanggal: t, kunjungan: pk.get(t) || 0, pesanan: p?.pesanan || 0, omzet: p?.omzet || 0 }; });

	const judul = new Map(daftarHalaman.map((h) => [h.id, h.title]));
	/** @type {any[]} */
	const perHalaman = [...new Set([...hlmK, ...hlmP].map((x) => x.p))].map((p) => ({ id: p, judul: judul.get(p) || 'Halaman yang sudah dihapus', ada: judul.has(p), kunjungan: 0, klik: 0, kontak: 0, pesanan: 0, dibayar: 0, omzet: 0, ...N(hlmK.find((/** @type {any} */ x) => x.p === p)), ...N(hlmP.find((/** @type {any} */ x) => x.p === p)) })).sort((a, b) => b.omzet - a.omzet || b.kunjungan - a.kunjungan);

	return {
		ringkas: gabung(a1[0], b1[0], total(r.dari, r.sampai)), sebelumnya: gabung(a2[0], b2[0], total(String(lalu[1]), String(lalu[2]))),
		asal: [...asal.values()], harian, perHalaman,
		jam: Array.from({ length: 24 }, (_, i) => Number(jam.find((/** @type {any} */ x) => Number(x.jam) === i)?.n) || 0),
		perangkat: alat.map(N), tombol: await namaTombol(unitId, klik), adaBiaya: pakaiBiaya, sejak: pertama[0]?.t ? String(pertama[0].t) : null
	};
}

/** Tulisan tombol diambil dari halaman, bukan dari browser pengunjung. @param {number} unitId @param {any[]} klik */
async function namaTombol(unitId, klik) {
	if (!klik.length) return [];
	const ids = [...new Set(klik.map((k) => k.p))], rinci = [...new Set(klik.map((k) => k.rinci).filter(Boolean))];
	const [hal, prod] = await Promise.all([
		kueri('SELECT id, title, content_json contentJson FROM landing_pages WHERE unit_id = ? AND id IN (?)', [unitId, ids]),
		rinci.length ? kueri('SELECT id, nama FROM products WHERE unit_id = ? AND id IN (?)', [unitId, rinci]) : []
	]);
	const produk = new Map(prod.map((/** @type {any} */ p) => [String(p.id), p.nama]));
	/** @type {Map<string, any>} */
	const el = new Map(hal.flatMap((/** @type {any} */ h) => semuaElemen(dokEditor(h)).map((e) => [`${h.id}.${e.id}`, { e, judul: h.title }])));
	return klik.map((k) => {
		if (k.elemen === 'wa-mengambang') return { teks: 'Tombol WhatsApp mengambang', halaman: hal.find((/** @type {any} */ h) => h.id === k.p)?.title || '', n: Number(k.n) };
		const x = el.get(`${k.p}.${k.elemen}`), d = x?.e.data;
		if (!x) return null;
		const teks = k.rinci && produk.get(k.rinci) ? `Beli ${produk.get(k.rinci)}` : teksPolos(d.tombol && d.nama ? `${d.tombol} (${d.nama})` : d.tombol && d.judul ? `${d.tombol} (${d.judul})` : d.teks || d.tombol || d.judul || d.html || '') || 'Gambar atau ikon';
		return { teks: String(teks).slice(0, 80), halaman: x.judul, n: Number(k.n) };
	}).filter(Boolean).slice(0, 15);
}

// ── Biaya iklan ─────────────────────────────────────────────────────────────

/** Angka rupiah yang ditulis bebas: "1.500.000", "Rp 1500000", "1,5jt". @param {unknown} v */
export function bacaRupiah(v) {
	const s = String(v ?? '').toLowerCase().replace(/rp|\s/g, ''), m = s.match(/^(\d[\d.,]*)(rb|ribu|jt|juta)?$/);
	if (!m) return NaN;
	const kali = /^r/.test(m[2] || '') ? 1e3 : /^j/.test(m[2] || '') ? 1e6 : 1;
	const a = m[2] && !/^\d{1,3}([.,]\d{3})+$/.test(m[1]) ? m[1].replace(',', '.') : m[1].replace(/,\d{1,2}$/, '').replace(/[.,]/g, '');
	return Math.round(Number(a) * kali);
}
const rupiahSah = (/** @type {unknown} */ v, /** @type {string} */ nama) => { const n = bacaRupiah(v); if (!Number.isFinite(n) || n <= 0) throw new LandingError(`${nama} belum benar. Tulis angkanya saja, misalnya 150000.`); if (n > 1e11) throw new LandingError(`${nama} terlalu besar. Periksa lagi jumlah nolnya.`); return n; };

/** @param {number} unitId */
export const daftarBiaya = async (unitId) => { await pastikanTabelAnalisis(); return (await kueri('SELECT id, sumber, kampanye, mulai, sampai, biaya FROM lp_biaya WHERE unit_id = ? ORDER BY sampai DESC, id DESC LIMIT 200', [unitId])).map((/** @type {any} */ b) => ({ ...b, mulai: String(b.mulai), sampai: String(b.sampai), biaya: Number(b.biaya) })); };
/** @param {number} unitId @param {any} d */
export async function catatBiaya(unitId, d) {
	const sumber = String(d.sumber ?? ''), mulai = tanggalSah(d.mulai), sampai = tanggalSah(d.sampai) || mulai;
	if (!SUMBER_BIAYA.includes(sumber)) throw new LandingError('Pilih tempat iklannya');
	if (!mulai) throw new LandingError('Tanggal mulainya belum benar');
	if (sampai < mulai) throw new LandingError('Tanggal selesai lebih awal dari tanggal mulai');
	if (utc(sampai) - utc(mulai) > 366 * HARI) throw new LandingError('Rentangnya paling lama satu tahun');
	const biaya = rupiahSah(d.biaya, 'Biaya');
	await pastikanTabelAnalisis();
	const [j] = await kueri('SELECT COUNT(*) n FROM lp_biaya WHERE unit_id = ?', [unitId]);
	if (Number(j.n) >= 2000) throw new LandingError('Catatan biaya sudah penuh. Hapus yang lama dulu.');
	await kueri('INSERT INTO lp_biaya (unit_id, sumber, kampanye, mulai, sampai, biaya, dibuat) VALUES (?,?,?,?,?,?,?)', [unitId, sumber, rapiKunci(d.kampanye), mulai, sampai, biaya, nowSqlWIB()]);
}
/** @param {'lp_biaya' | 'lp_tautan' | 'lp_pesanan'} tabel @param {number} unitId @param {unknown} id */
async function hapusBaris(tabel, unitId, id) {
	await pastikanTabelAnalisis();
	const h = await kueri(`DELETE FROM ${tabel} WHERE id = ? AND unit_id = ?${tabel === 'lp_pesanan' ? " AND jenis = 'WA'" : ''}`, [Number(id) || 0, unitId]);
	if (!h.affectedRows) throw new LandingError('Data tidak ditemukan', 404);
}
export const hapusBiaya = (/** @type {number} */ u, /** @type {unknown} */ id) => hapusBaris('lp_biaya', u, id);
export const hapusTautan = (/** @type {number} */ u, /** @type {unknown} */ id) => hapusBaris('lp_tautan', u, id);
export const hapusPenjualanWa = (/** @type {number} */ u, /** @type {unknown} */ id) => hapusBaris('lp_pesanan', u, id);

// ── Tautan iklan ────────────────────────────────────────────────────────────

/** @param {number} unitId */
export const daftarTautan = async (unitId) => { await pastikanTabelAnalisis(); return kueri('SELECT t.id, t.sumber, t.media, t.kampanye, t.konten, l.title judul, l.page_slug alamat, l.is_active aktif FROM lp_tautan t JOIN landing_pages l ON l.id = t.landing_page_id AND l.unit_id = t.unit_id WHERE t.unit_id = ? ORDER BY t.id DESC LIMIT 200', [unitId]); };
/** @param {number} unitId @param {any} d */
export async function buatTautan(unitId, d) {
	const [sumber, media] = String(d.tempat ?? '').split('|');
	if (!TEMPAT_IKLAN.some(([s, m]) => s === sumber && m === media)) throw new LandingError('Pilih tempat tautannya dipasang');
	const kampanye = rapiKunci(d.kampanye), konten = rapiKunci(d.konten);
	if (!kampanye) throw new LandingError('Beri nama promonya, misalnya Promo Lebaran');
	await pastikanTabelAnalisis();
	const [h] = await kueri('SELECT id FROM landing_pages WHERE id = ? AND unit_id = ?', [Number(d.halaman) || 0, unitId]);
	if (!h) throw new LandingError('Pilih halamannya');
	const [j] = await kueri('SELECT COUNT(*) n FROM lp_tautan WHERE unit_id = ?', [unitId]);
	if (Number(j.n) >= 500) throw new LandingError('Daftar tautan sudah penuh. Hapus yang lama dulu.');
	await kueri('INSERT IGNORE INTO lp_tautan (unit_id, landing_page_id, sumber, media, kampanye, konten, dibuat) VALUES (?,?,?,?,?,?,?)', [unitId, h.id, sumber, media, kampanye, konten, nowSqlWIB()]);
	const [t] = await kueri('SELECT id FROM lp_tautan WHERE landing_page_id = ? AND sumber = ? AND media = ? AND kampanye = ? AND konten = ?', [h.id, sumber, media, kampanye, konten]);
	return Number(t.id);
}

// ── Penjualan lewat WhatsApp ────────────────────────────────────────────────

/** Klik WhatsApp terbaru dan penjualan yang sudah dicatat. @param {number} unitId */
export async function daftarWa(unitId) {
	await pastikanTabelAnalisis();
	const [klik, jual] = await Promise.all([
		kueri(`SELECT k.kode, k.waktu, k.sumber, k.media, k.kampanye, l.title judul FROM lp_kunjungan k LEFT JOIN landing_pages l ON l.id = k.landing_page_id
			WHERE k.unit_id = ? AND k.klik_wa > 0 AND k.tanggal >= DATE_SUB(?, INTERVAL 30 DAY) AND NOT EXISTS (SELECT 1 FROM lp_pesanan p WHERE p.kunjungan_id = k.id AND p.jenis = 'WA') ORDER BY k.id DESC LIMIT 50`, [unitId, todayStrWIB()]),
		kueri(`SELECT p.id, p.tanggal, p.catatan, p.sumber, p.media, p.kampanye, k.kode, s.order_number nomor, ${NILAI} nominal, ${LUNAS} lunas, l.title judul FROM lp_pesanan p LEFT JOIN ecommerce_orders o ON o.id = p.order_id LEFT JOIN pos_orders s ON s.id = p.pos_order_id LEFT JOIN lp_kunjungan k ON k.id = p.kunjungan_id LEFT JOIN landing_pages l ON l.id = p.landing_page_id
			WHERE p.unit_id = ? AND p.jenis = 'WA' ORDER BY p.id DESC LIMIT 100`, [unitId])
	]);
	return { klik: klik.map((/** @type {any} */ x) => ({ ...x, waktu: String(x.waktu) })), jual: jual.map((/** @type {any} */ x) => ({ ...x, tanggal: String(x.tanggal), nominal: Number(x.nominal) || 0, lunas: Number(x.lunas) === 1 })) };
}
/**
 * Kode dari chat pelanggan + nominal (atau nomor transaksi kasir) → penjualan milik iklan yang membawanya. Hanya untuk analisis:
 * tidak menambah transaksi keuangan dan tidak mengubah stok.
 * @param {number} unitId @param {any} d
 */
export async function catatPenjualanWa(unitId, d) {
	const kode = rapiKode(d.kode), nomor = String(d.nomor ?? '').trim().slice(0, 100);
	if (!kode) throw new LandingError('Kodenya enam huruf atau angka, ada di akhir chat pelanggan. Contoh: K7F3QX');
	await pastikanTabelAnalisis();
	const [k] = await kueri('SELECT id, landing_page_id p, sumber, media, kampanye, konten FROM lp_kunjungan WHERE unit_id = ? AND kode = ? ORDER BY klik_wa > 0 DESC, id DESC LIMIT 1', [unitId, kode]);
	if (!k) throw new LandingError(`Kode ${kode} tidak ditemukan. Periksa lagi hurufnya di chat pelanggan.`, 404);
	/** @type {number | null} */ let pos = null; /** @type {number | null} */ let nominal = null;
	if (nomor) {
		const [s] = await kueri('SELECT id, status FROM pos_orders WHERE unit_id = ? AND order_number = ?', [unitId, nomor]);
		if (!s) throw new LandingError(`Transaksi kasir ${nomor} tidak ditemukan`, 404);
		if (s.status !== 'PAID') throw new LandingError(`Transaksi ${nomor} belum lunas atau sudah dibatalkan`);
		pos = s.id;
	} else nominal = rupiahSah(d.nominal, 'Nominal');
	const hari = todayStrWIB(), t = tanggalSah(d.tanggal), tanggal = t && t <= hari ? t : hari;
	try {
		await kueri("INSERT INTO lp_pesanan (unit_id, landing_page_id, kunjungan_id, jenis, pos_order_id, nominal, catatan, tanggal, waktu, sumber, media, kampanye, konten) VALUES (?,?,?,'WA',?,?,?,?,?,?,?,?,?)", [unitId, k.p, k.id, pos, nominal, String(d.catatan ?? '').trim().slice(0, 120), tanggal, nowSqlWIB(), k.sumber, k.media, k.kampanye, k.konten]);
	} catch (e) { if (/** @type {any} */ (e)?.code === 'ER_DUP_ENTRY') throw new LandingError(`Transaksi ${nomor} sudah dicatat sebelumnya`, 409); throw e; }
}
