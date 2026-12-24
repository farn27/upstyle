/**
 * Kendali iklan. Ini uang sungguhan, jadi setiap perubahan:
 *  1. hanya untuk kampanye milik unit ini, satu per satu (kunci di database);
 *  2. membaca keadaan terkini dari platform dulu, dan batal bila sudah berbeda dari yang dilihat pemilik;
 *  3. tidak boleh membuat total anggaran harian melewati batas yang ditetapkan pemilik;
 *  4. dicatat sebelum dikirim, lalu dipastikan dengan membaca ulang dari platform.
 */
import { rapiKunci } from '$lib/landing/asal.js';
import { nowSqlWIB } from '$lib/server/dateUtils';
import { rupiah } from '$lib/landing/analisis/hitung.js';
import { catat, hasilCatatan } from './catatan.js';
import { koneksiUnit, kunciAkses, simpanKampanye } from './koneksi.js';
import { adapter } from './platform.js';
import { PlatformError } from './panggil.js';
import { IklanError, denganKunci, kueri, pastikanTabelIklan } from './tabel.js';

export const ANGGARAN_MIN = 10000, ANGGARAN_MAKS = 1e9, PERUBAHAN_PER_JAM = 60;

/** @param {number} unitId */
export async function bacaSetelan(unitId) {
	await pastikanTabelIklan();
	const [s] = await kueri('SELECT batas_harian, batas_naik, otomatis FROM ads_setelan WHERE unit_id = ?', [unitId]);
	return { batasHarian: s?.batas_harian == null ? null : Number(s.batas_harian), batasNaik: Number(s?.batas_naik ?? 20), otomatis: Boolean(s?.otomatis) };
}
/** @param {number} unitId @param {{ batasHarian: number, batasNaik: number }} d @param {number} userId */
export async function simpanBatas(unitId, d, userId) {
	if (!Number.isFinite(d.batasHarian) || d.batasHarian < ANGGARAN_MIN || d.batasHarian > ANGGARAN_MAKS) throw new IklanError(`Batas harian minimal ${rupiah(ANGGARAN_MIN)}.`);
	if (!Number.isInteger(d.batasNaik) || d.batasNaik < 5 || d.batasNaik > 100) throw new IklanError('Batas kenaikan harus antara 5% dan 100%.');
	const lama = await bacaSetelan(unitId);
	await kueri('INSERT INTO ads_setelan (unit_id, batas_harian, batas_naik) VALUES (?,?,?) ON DUPLICATE KEY UPDATE batas_harian = VALUES(batas_harian), batas_naik = VALUES(batas_naik)', [unitId, d.batasHarian, d.batasNaik]);
	await catat({ unitId, userId, oleh: 'pemilik', aksi: 'batas', sebelum: lama.batasHarian ?? '', sesudah: d.batasHarian, hasil: 'berhasil' });
}

/** Total anggaran harian yang sedang aktif di semua platform. @param {number} unitId @param {number} [kecuali] */
export async function anggaranAktif(unitId, kecuali = 0) {
	const [r] = await kueri("SELECT COALESCE(SUM(c.anggaran), 0) n, COALESCE(SUM(c.anggaran IS NULL), 0) gelap FROM ads_kampanye c JOIN ads_koneksi k ON k.id = c.koneksi_id AND k.status = 'AKTIF' WHERE c.unit_id = ? AND c.status = 'AKTIF' AND c.id <> ?", [unitId, kecuali]);
	return { total: Number(r.n), takDiketahui: Number(r.gelap) };
}

/**
 * @param {number} unitId @param {{ id: number, aksi: 'jeda' | 'aktif' | 'anggaran', nilai?: number, lama?: number | null, yakin?: boolean }} d
 * @param {{ oleh: 'pemilik' | 'autopilot', userId?: number | null, sebab?: string }} o
 */
export async function ubahKampanye(unitId, d, o) {
	if (!['jeda', 'aktif', 'anggaran'].includes(d.aksi)) throw new IklanError('Perubahan tidak dikenali.');
	const nilai = Number(d.nilai);
	if (d.aksi === 'anggaran' && (!Number.isInteger(nilai) || nilai < ANGGARAN_MIN || nilai > ANGGARAN_MAKS)) throw new IklanError(`Anggaran harian minimal ${rupiah(ANGGARAN_MIN)}, dalam rupiah bulat.`);
	await pastikanTabelIklan();
	return denganKunci(`ubah:${unitId}`, async () => {
		const [awal] = await kueri('SELECT id, platform, koneksi_id, luar_id, nama FROM ads_kampanye WHERE id = ? AND unit_id = ?', [Number(d.id) || 0, unitId]);
		if (!awal) throw new IklanError('Iklan tidak ditemukan.', 404);
		const [laju] = await kueri("SELECT COUNT(*) n FROM ads_catatan WHERE unit_id = ? AND aksi IN ('jeda','aktif','anggaran') AND waktu >= DATE_SUB(?, INTERVAL 1 HOUR)", [unitId, nowSqlWIB()]);
		if (Number(laju.n) >= PERUBAHAN_PER_JAM && d.aksi !== 'jeda') throw new IklanError('Terlalu banyak perubahan dalam satu jam. Coba lagi nanti.', 429);
		const k = await koneksiUnit(unitId, awal.platform), a = adapter(awal.platform), kunci = await kunciAkses(k);

		await simpanKampanye(k, await a.kampanye(kunci));
		const [c] = await kueri('SELECT * FROM ads_kampanye WHERE id = ? AND unit_id = ?', [awal.id, unitId]);
		const kini = c.anggaran == null ? null : Number(c.anggaran), setelan = await bacaSetelan(unitId);
		if (c.status === 'HILANG' || c.status === 'CSV') throw new IklanError('Iklan ini sudah tidak ada di akun iklannya.', 409);
		if (d.aksi === 'jeda' && c.status === 'JEDA') return { sudah: true, pesan: 'Iklan ini memang sedang dijeda.' };
		if (d.aksi === 'aktif' && c.status === 'AKTIF') return { sudah: true, pesan: 'Iklan ini memang sudah aktif.' };
		if (d.aksi === 'anggaran') {
			if (!c.anggaran_ref || kini == null) throw new IklanError(c.anggaran_di === 'total' ? 'Iklan ini memakai anggaran total, bukan harian. Ubah dari pengelola iklannya.' : 'Anggarannya diatur di beberapa set iklan. Ubah dari pengelola iklannya.');
			if (d.lama != null && Number(d.lama) !== kini) throw new IklanError(`Anggarannya sudah berubah menjadi ${rupiah(kini)}. Periksa lagi sebelum mengubah.`, 409);
			if (nilai === kini) return { sudah: true, pesan: 'Anggarannya sudah sebesar itu.' };
			if (nilai > kini * (1 + setelan.batasNaik / 100) + 1 && !(o.oleh === 'pemilik' && d.yakin)) throw new IklanError(`Kenaikannya lebih dari ${setelan.batasNaik}%. Kenaikan besar sekaligus sering membuat hasil iklan tidak stabil. Centang persetujuan bila memang mau.`, 422);
		}
		const tambahUang = d.aksi === 'aktif' || (d.aksi === 'anggaran' && c.status === 'AKTIF' && nilai > Number(kini));
		if (tambahUang) {
			if (setelan.batasHarian == null) throw new IklanError('Tetapkan dulu batas anggaran harian di tab Pengaman. Itu yang menjaga uang iklanmu.', 409);
			if (d.aksi === 'aktif' && kini == null) throw new IklanError('Anggaran harian iklan ini tidak bisa dibaca, jadi pengaman tidak bisa menjaganya. Aktifkan dari pengelola iklannya.', 422);
			const lain = await anggaranAktif(unitId, c.id), jadi = lain.total + (d.aksi === 'aktif' ? Number(kini) : nilai);
			if (jadi > setelan.batasHarian) throw new IklanError(`Total anggaran harian akan menjadi ${rupiah(jadi)}, melewati batasmu ${rupiah(setelan.batasHarian)}.`, 422);
		}

		const id = await catat({ unitId, userId: o.userId, kampanyeId: c.id, nama: c.nama, platform: c.platform, oleh: o.oleh, aksi: d.aksi, sebelum: d.aksi === 'anggaran' ? kini : c.status, sesudah: d.aksi === 'anggaran' ? nilai : d.aksi === 'aktif' ? 'AKTIF' : 'JEDA', hasil: 'proses', pesan: o.sebab });
		const cocok = (/** @type {any} */ x) => x && (d.aksi === 'anggaran' ? Number(x.anggaran) === nilai : x.status === (d.aksi === 'aktif' ? 'AKTIF' : 'JEDA'));
		/** @type {unknown} */ let salah = null;
		try {
			if (d.aksi === 'anggaran') await a.ubahAnggaran(kunci, { luarId: c.luar_id, anggaranRef: c.anggaran_ref }, nilai);
			else await a.ubahStatus(kunci, { luarId: c.luar_id }, d.aksi === 'aktif');
		} catch (e) {
			salah = e;
			// Ditolak dengan jelas: tidak ada yang berubah. Selain itu hasilnya dibaca dari platform, bukan ditebak
			if (e instanceof PlatformError && e.jenis !== 'ragu') { await hasilCatatan(id, 'gagal', e.message); throw e; }
		}
		let akhir = null;
		try { const baru = await a.kampanye(kunci); akhir = baru.find((x) => x.luarId === c.luar_id); await simpanKampanye(k, baru); } catch { /* dipastikan oleh sinkron berikutnya */ }
		if (!cocok(akhir)) {
			const pesan = akhir && salah ? 'Perubahannya tidak masuk. Coba lagi.' : 'Perubahan sudah dikirim, tetapi hasilnya belum bisa dipastikan. Tarik ulang datanya, atau periksa di pengelola iklan.';
			await hasilCatatan(id, akhir && salah ? 'gagal' : 'ragu', pesan);
			throw new IklanError(pesan, 502);
		}
		if (d.aksi === 'jeda') await kueri('UPDATE ads_kampanye SET dijeda_oleh = ? WHERE id = ?', [o.oleh === 'autopilot' ? 'autopilot' : 'pemilik', c.id]);
		await hasilCatatan(id, 'berhasil', o.sebab);
		return { sudah: false, pesan: d.aksi === 'anggaran' ? `Anggaran ${c.nama} sekarang ${rupiah(nilai)} per hari.` : d.aksi === 'aktif' ? `${c.nama} sekarang aktif.` : `${c.nama} sudah dijeda.` };
	}, 8);
}

/** Kode promo dan produk yang dikaitkan ke kampanye. @param {number} unitId @param {{ id: unknown, utm: unknown, produk: unknown }} d */
export async function kaitkan(unitId, d) {
	await pastikanTabelIklan();
	const [c] = await kueri('SELECT id, nama FROM ads_kampanye WHERE id = ? AND unit_id = ?', [Number(d.id) || 0, unitId]);
	if (!c) throw new IklanError('Iklan tidak ditemukan.', 404);
	const produk = String(d.produk ?? '').slice(0, 50) || null, utm = rapiKunci(d.utm);
	if (produk && !(await kueri('SELECT id FROM products WHERE id = ? AND unit_id = ? AND deleted_at IS NULL', [produk, unitId])).length) throw new IklanError('Produk tidak ditemukan.', 404);
	await kueri('UPDATE ads_kampanye SET utm = ?, utm_sendiri = ?, produk_id = ? WHERE id = ? AND unit_id = ?', [utm || rapiKunci(c.nama), utm && utm !== rapiKunci(c.nama) ? 1 : 0, produk, c.id, unitId]);
}
