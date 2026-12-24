/**
 * Tabel Pusat Iklan. Dibuat otomatis saat pertama dipakai (pola yang sama dengan lp_*), dan tidak menyentuh tabel lama.
 * Token akun iklan selalu tersimpan terenkripsi (AES-256-GCM, crypto.js) dan tidak pernah dikirim ke browser.
 */
import { pool } from '$lib/server/drizzle';
import { log } from '$lib/server/logger';
import { LandingError } from '$lib/server/landingPage';

/** Galat yang pesannya memang untuk pengguna. */
export class IklanError extends LandingError {}

const UNIT = (/** @type {string} */ n) => `CONSTRAINT fk_${n}_unit FOREIGN KEY (unit_id) REFERENCES unit_bisnis(id) ON DELETE CASCADE`;
export const DDL = [
	`CREATE TABLE IF NOT EXISTS ads_koneksi (
		id INT AUTO_INCREMENT PRIMARY KEY,
		unit_id INT NOT NULL,
		platform VARCHAR(8) NOT NULL,
		status VARCHAR(8) NOT NULL,
		akun_id VARCHAR(40) NOT NULL DEFAULT '',
		akun_nama VARCHAR(150) NOT NULL DEFAULT '',
		induk_id VARCHAR(40) NOT NULL DEFAULT '',
		zona VARCHAR(64) NOT NULL DEFAULT '',
		token TEXT NULL,
		segar TEXT NULL,
		habis BIGINT NULL,
		galat VARCHAR(200) NOT NULL DEFAULT '',
		sinkron BIGINT NULL,
		sinkron_mulai BIGINT NULL,
		dibuat DATETIME NOT NULL,
		UNIQUE KEY uq_adk (unit_id, platform),
		KEY idx_adk_status (status, sinkron),
		${UNIT('adk')}
	)`,
	`CREATE TABLE IF NOT EXISTS ads_kampanye (
		id INT AUTO_INCREMENT PRIMARY KEY,
		unit_id INT NOT NULL,
		koneksi_id INT NOT NULL,
		platform VARCHAR(8) NOT NULL,
		luar_id VARCHAR(64) NOT NULL,
		nama VARCHAR(200) NOT NULL,
		status VARCHAR(8) NOT NULL,
		status_asli VARCHAR(60) NOT NULL DEFAULT '',
		tujuan VARCHAR(60) NOT NULL DEFAULT '',
		anggaran DECIMAL(15,2) NULL,
		anggaran_di VARCHAR(10) NOT NULL DEFAULT '',
		anggaran_ref VARCHAR(120) NOT NULL DEFAULT '',
		utm VARCHAR(80) NOT NULL DEFAULT '',
		utm_sendiri TINYINT NOT NULL DEFAULT 0,
		produk_id VARCHAR(50) NULL,
		dijeda_oleh VARCHAR(20) NOT NULL DEFAULT '',
		diperbarui DATETIME NOT NULL,
		UNIQUE KEY uq_adc (koneksi_id, luar_id),
		KEY idx_adc_unit (unit_id, status),
		${UNIT('adc')},
		CONSTRAINT fk_adc_koneksi FOREIGN KEY (koneksi_id) REFERENCES ads_koneksi(id) ON DELETE CASCADE
	)`,
	`CREATE TABLE IF NOT EXISTS ads_harian (
		kampanye_id INT NOT NULL,
		tanggal DATE NOT NULL,
		unit_id INT NOT NULL,
		biaya DECIMAL(15,2) NOT NULL DEFAULT 0,
		tayang BIGINT UNSIGNED NOT NULL DEFAULT 0,
		klik BIGINT UNSIGNED NOT NULL DEFAULT 0,
		konversi DECIMAL(12,2) NOT NULL DEFAULT 0,
		nilai DECIMAL(15,2) NOT NULL DEFAULT 0,
		PRIMARY KEY (kampanye_id, tanggal),
		KEY idx_adh_unit (unit_id, tanggal),
		${UNIT('adh')},
		CONSTRAINT fk_adh_kampanye FOREIGN KEY (kampanye_id) REFERENCES ads_kampanye(id) ON DELETE CASCADE
	)`,
	`CREATE TABLE IF NOT EXISTS ads_setelan (
		unit_id INT PRIMARY KEY,
		batas_harian DECIMAL(15,2) NULL,
		batas_naik TINYINT UNSIGNED NOT NULL DEFAULT 20,
		otomatis TINYINT NOT NULL DEFAULT 0,
		${UNIT('ads')}
	)`,
	`CREATE TABLE IF NOT EXISTS ads_aturan (
		unit_id INT NOT NULL,
		jenis VARCHAR(12) NOT NULL,
		aktif TINYINT NOT NULL DEFAULT 0,
		otomatis TINYINT NOT NULL DEFAULT 0,
		nilai INT NOT NULL DEFAULT 0,
		PRIMARY KEY (unit_id, jenis),
		${UNIT('ada')}
	)`,
	`CREATE TABLE IF NOT EXISTS ads_saran (
		id BIGINT AUTO_INCREMENT PRIMARY KEY,
		unit_id INT NOT NULL,
		kampanye_id INT NOT NULL,
		jenis VARCHAR(12) NOT NULL,
		aksi VARCHAR(10) NOT NULL,
		nilai DECIMAL(15,2) NULL,
		lama DECIMAL(15,2) NULL,
		alasan VARCHAR(300) NOT NULL,
		status VARCHAR(10) NOT NULL DEFAULT 'baru',
		tanggal DATE NOT NULL,
		waktu DATETIME NOT NULL,
		UNIQUE KEY uq_adsr (kampanye_id, jenis, tanggal),
		KEY idx_adsr_unit (unit_id, status),
		${UNIT('adsr')},
		CONSTRAINT fk_adsr_kampanye FOREIGN KEY (kampanye_id) REFERENCES ads_kampanye(id) ON DELETE CASCADE
	)`,
	`CREATE TABLE IF NOT EXISTS ads_catatan (
		id BIGINT AUTO_INCREMENT PRIMARY KEY,
		unit_id INT NOT NULL,
		user_id INT NULL,
		kampanye_id INT NULL,
		nama VARCHAR(200) NOT NULL DEFAULT '',
		platform VARCHAR(8) NOT NULL DEFAULT '',
		oleh VARCHAR(10) NOT NULL,
		aksi VARCHAR(12) NOT NULL,
		sebelum VARCHAR(60) NOT NULL DEFAULT '',
		sesudah VARCHAR(60) NOT NULL DEFAULT '',
		hasil VARCHAR(10) NOT NULL,
		pesan VARCHAR(300) NOT NULL DEFAULT '',
		waktu DATETIME NOT NULL,
		KEY idx_adct_unit (unit_id, id),
		KEY idx_adct_kampanye (kampanye_id, aksi, waktu),
		${UNIT('adct')}
	)`,
	`CREATE TABLE IF NOT EXISTS ads_media (
		id INT AUTO_INCREMENT PRIMARY KEY,
		unit_id INT NOT NULL,
		jenis VARCHAR(5) NOT NULL,
		asal VARCHAR(8) NOT NULL,
		url VARCHAR(300) NOT NULL,
		berkas VARCHAR(160) NOT NULL,
		judul VARCHAR(120) NOT NULL DEFAULT '',
		lebar SMALLINT UNSIGNED NOT NULL DEFAULT 0,
		tinggi SMALLINT UNSIGNED NOT NULL DEFAULT 0,
		detik SMALLINT UNSIGNED NOT NULL DEFAULT 0,
		ukuran INT UNSIGNED NOT NULL DEFAULT 0,
		dibuat DATETIME NOT NULL,
		KEY idx_adm_unit (unit_id, id),
		${UNIT('adm')}
	)`,
	`CREATE TABLE IF NOT EXISTS ads_pakai_ai (
		id BIGINT AUTO_INCREMENT PRIMARY KEY,
		user_id INT NOT NULL,
		unit_id INT NOT NULL,
		jenis VARCHAR(5) NOT NULL,
		status VARCHAR(8) NOT NULL,
		ref VARCHAR(200) NOT NULL DEFAULT '',
		media_id INT NULL,
		bulan CHAR(7) NOT NULL,
		waktu DATETIME NOT NULL,
		mulai BIGINT NOT NULL,
		KEY idx_adp_user (user_id, bulan, jenis, status),
		KEY idx_adp_bulan (bulan, jenis, status),
		${UNIT('adp')}
	)`
];
const NAMA = DDL.map((q) => /** @type {RegExpMatchArray} */ (q.match(/EXISTS (\w+)/))[1]);

/** @type {Promise<void> | null} */
let siap = null;
/** Pastikan tabelnya ada, sekali per instans. */
export function pastikanTabelIklan() {
	siap ??= (async () => {
		// Pratinjau branch bisa memakai database asli: jangan membuat tabel sebelum fiturnya benar-benar dirilis
		if (process.env.VERCEL_ENV === 'preview') {
			const [b] = /** @type {any} */ (await pool.query('SELECT COUNT(*) n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (?)', [NAMA]));
			if (Number(b[0].n) < DDL.length) throw new IklanError('Pusat Iklan aktif setelah versi ini dirilis.', 503);
			return;
		}
		for (const q of DDL) {
			try { await pool.query(q); } catch (e) { log.api.error({ err: e }, '[Iklan] Tabel dibuat tanpa kunci asing'); await pool.query(q.replace(/,\s*CONSTRAINT[^\n]*/g, '')); }
		}
	})().catch((e) => { siap = null; throw e; });
	return siap;
}
/** @param {string} sql @param {any[]} [nilai] @returns {Promise<any>} */
export const kueri = async (sql, nilai = []) => (await pool.query(sql, nilai))[0];

/**
 * Kunci bernama di MySQL: dua permintaan untuk hal yang sama berjalan bergantian, juga antar-server.
 * @template T @param {string} nama @param {() => Promise<T>} kerja @param {number} [tunggu] detik @returns {Promise<T>}
 */
export async function denganKunci(nama, kerja, tunggu = 0) {
	const s = await pool.getConnection();
	try {
		const [r] = /** @type {any} */ (await s.query('SELECT GET_LOCK(?, ?) k', [`iklan:${nama}`.slice(0, 64), tunggu]));
		if (Number(r[0].k) !== 1) throw new IklanError('Perubahan sebelumnya masih diproses. Tunggu sebentar lalu coba lagi.', 409);
		try { return await kerja(); } finally { await s.query('SELECT RELEASE_LOCK(?)', [`iklan:${nama}`.slice(0, 64)]).catch(() => {}); }
	} finally { s.release(); }
}
