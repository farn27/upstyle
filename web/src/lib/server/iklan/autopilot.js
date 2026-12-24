/**
 * Autopilot: memeriksa iklan tiap jam dan memberi saran, atau menjalankannya sendiri bila pemilik mengizinkan.
 * Yang boleh berjalan sendiri hanya menjeda dan menaikkan anggaran di dalam batas. Mengaktifkan iklan selalu menunggu pemilik.
 */
import { nowSqlWIB, todayStrWIB } from '$lib/server/dateUtils';
import { log } from '$lib/server/logger';
import { bulatAnggaran, jenuh, pindahAnggaran } from '$lib/iklan/hitung.js';
import { angka, persen, rupiah } from '$lib/landing/analisis/hitung.js';
import { catat } from './catatan.js';
import { bacaSetelan, ubahKampanye } from './kendali.js';
import { geser, labaIklan } from './laba.js';
import { sinkronkan } from './koneksi.js';
import { IklanError, kueri, pastikanTabelIklan } from './tabel.js';

/** nilai = [bawaan, minimal, maksimal] */
export const ATURAN = /** @type {Record<string, { nilai: [number, number, number], bisaOtomatis: boolean }>} */ ({
	stok: { nilai: [3, 0, 1000], bisaOtomatis: true }, rugi: { nilai: [0, 0, 0], bisaOtomatis: true }, naik: { nilai: [15, 5, 20], bisaOtomatis: true }, jenuh: { nilai: [0, 0, 0], bisaOtomatis: false }
});
const SEGAR = 3 * 3600000, JEDA_NAIK_HARI = 3;

/** @param {number} unitId */
export async function bacaAturan(unitId) {
	await pastikanTabelIklan();
	const b = await kueri('SELECT jenis, aktif, otomatis, nilai FROM ads_aturan WHERE unit_id = ?', [unitId]);
	return Object.fromEntries(Object.entries(ATURAN).map(([j, a]) => { const x = b.find((/** @type {any} */ y) => y.jenis === j); return [j, { aktif: x ? Boolean(x.aktif) : true, otomatis: Boolean(x?.otomatis) && a.bisaOtomatis, nilai: x ? Number(x.nilai) : a.nilai[0], bisaOtomatis: a.bisaOtomatis }]; }));
}
/** @param {number} unitId @param {Record<string, string>} d @param {number} userId */
export async function simpanAturan(unitId, d, userId) {
	const setelan = await bacaSetelan(unitId), otomatis = d.otomatis === '1';
	if (otomatis && setelan.batasHarian == null) throw new IklanError('Tetapkan dulu batas anggaran harian di tab Pengaman sebelum Autopilot boleh bertindak sendiri.', 409);
	const isi = Object.entries(ATURAN).map(([j, a]) => {
		const n = a.nilai[2] ? Number(d[`${j}_nilai`] ?? a.nilai[0]) : 0;
		if (!Number.isInteger(n) || n < a.nilai[1] || n > a.nilai[2]) throw new IklanError(`Angka untuk aturan ${j} harus antara ${a.nilai[1]} dan ${a.nilai[2]}.`);
		return [unitId, j, d[`${j}_aktif`] === '1' ? 1 : 0, a.bisaOtomatis && d[`${j}_otomatis`] === '1' ? 1 : 0, n];
	});
	await kueri('INSERT INTO ads_aturan (unit_id, jenis, aktif, otomatis, nilai) VALUES ? ON DUPLICATE KEY UPDATE aktif = VALUES(aktif), otomatis = VALUES(otomatis), nilai = VALUES(nilai)', [isi]);
	await kueri('INSERT INTO ads_setelan (unit_id, otomatis) VALUES (?,?) ON DUPLICATE KEY UPDATE otomatis = VALUES(otomatis)', [unitId, otomatis ? 1 : 0]);
	if (otomatis !== setelan.otomatis) await catat({ unitId, userId, oleh: 'pemilik', aksi: 'autopilot', sebelum: setelan.otomatis ? 'otomatis' : 'saran', sesudah: otomatis ? 'otomatis' : 'saran', hasil: 'berhasil' });
}

/**
 * Apa yang disarankan, dari angka saja (murni, mudah diuji).
 * @param {any[]} baris baris labaIklan 14 hari sampai kemarin @param {Record<string, any>} aturan
 * @param {{ stok: Map<string, { nama: string, stok: number }>, pekan: Map<number, { kini: any, lalu: any }>, naikTerakhir: Set<number> }} x
 */
export function susunSaran(baris, aturan, x) {
	const hasil = [];
	for (const b of baris) {
		if (!b.id || !b.bisaKendali) continue;
		const p = b.produkId ? x.stok.get(String(b.produkId)) : null, s = aturan.stok;
		if (b.status === 'JEDA') {
			if (b.dijedaOleh === 'autopilot' && s.aktif && p && p.stok > Math.max(s.nilai * 2, s.nilai + 5)) hasil.push({ id: b.id, jenis: 'stok', aksi: 'aktif', nilai: null, lama: null, alasan: `Stok ${p.nama} sudah kembali ${angka(p.stok)}. Iklannya bisa diaktifkan lagi.` });
			continue;
		}
		if (b.status !== 'AKTIF') continue;
		if (s.aktif && p && p.stok <= s.nilai) { hasil.push({ id: b.id, jenis: 'stok', aksi: 'jeda', nilai: null, lama: null, alasan: p.stok > 0 ? `Stok ${p.nama} tinggal ${angka(p.stok)}.` : `Stok ${p.nama} habis.` }); continue; }
		if (aturan.rugi.aktif && b.putusan === 'rugi') { hasil.push({ id: b.id, jenis: 'rugi', aksi: 'jeda', nilai: null, lama: null, alasan: `Dalam 14 hari iklan ini rugi ${rupiah(-b.laba)}: biaya ${rupiah(b.biaya)}, laba barangnya ${rupiah(b.labaKotor)} dari ${angka(b.pesanan)} pesanan.` }); continue; }
		if (aturan.naik.aktif && b.putusan === 'untung' && b.bisaAnggaran && b.anggaran && !x.naikTerakhir.has(b.id) && b.biaya >= b.anggaran * 3 && !(p && p.stok <= s.nilai * 3)) {
			const baru = bulatAnggaran(b.anggaran * (1 + aturan.naik.nilai / 100));
			if (baru > b.anggaran) hasil.push({ id: b.id, jenis: 'naik', aksi: 'anggaran', nilai: baru, lama: b.anggaran, alasan: `Untung ${rupiah(b.laba)} dalam 14 hari dari ${angka(b.pesanan)} pesanan. Naikkan dari ${rupiah(b.anggaran)} ke ${rupiah(baru)} per hari.` });
		}
		const w = aturan.jenuh.aktif ? x.pekan.get(b.id) : null, turun = w ? jenuh(w.kini, w.lalu) : null;
		if (turun) hasil.push({ id: b.id, jenis: 'jenuh', aksi: 'segarkan', nilai: null, lama: null, alasan: `Orang yang menekan iklan ini turun ${persen(turun, 0)} dibanding pekan lalu. Biasanya karena sudah sering dilihat. Coba ganti foto atau videonya.` });
	}
	return hasil;
}

/** Periksa satu unit. @param {number} unitId */
export async function jalankanAutopilot(unitId) {
	const aturan = await bacaAturan(unitId), setelan = await bacaSetelan(unitId), hariIni = todayStrWIB();
	await kueri("UPDATE ads_saran SET status = 'basi' WHERE unit_id = ? AND status IN ('baru','gagal') AND tanggal < ?", [unitId, hariIni]);
	// Hanya akun yang datanya segar: keputusan dari angka lama lebih berbahaya daripada tidak memutuskan
	const segar = new Set((await kueri("SELECT platform FROM ads_koneksi WHERE unit_id = ? AND status = 'AKTIF' AND sinkron >= ?", [unitId, Date.now() - SEGAR])).map((/** @type {any} */ k) => k.platform));
	if (!segar.size) return { saran: 0, dijalankan: 0 };
	const kemarin = geser(hariIni, -1), { baris } = await labaIklan(unitId, { dari: geser(hariIni, -14), sampai: kemarin });
	const milik = baris.filter((b) => b.id && segar.has(b.platform)), produk = [...new Set(milik.map((b) => b.produkId).filter(Boolean))];
	const [stok, pekan, naik] = await Promise.all([
		produk.length ? kueri('SELECT id, nama, COALESCE(stok, 0) stok FROM products WHERE unit_id = ? AND id IN (?)', [unitId, produk]) : [],
		kueri('SELECT kampanye_id id, tanggal >= ? baru, SUM(tayang) tayang, SUM(klik) klik FROM ads_harian WHERE unit_id = ? AND tanggal BETWEEN ? AND ? GROUP BY kampanye_id, tanggal >= ?', [geser(hariIni, -7), unitId, geser(hariIni, -14), kemarin, geser(hariIni, -7)]),
		kueri("SELECT DISTINCT kampanye_id id FROM ads_catatan WHERE unit_id = ? AND aksi = 'anggaran' AND hasil IN ('berhasil','ragu','proses') AND waktu >= DATE_SUB(?, INTERVAL ? DAY)", [unitId, nowSqlWIB(), JEDA_NAIK_HARI])
	]);
	/** @type {Map<number, any>} */ const w = new Map();
	for (const h of pekan) { const v = w.get(h.id) || { kini: { tayang: 0, klik: 0 }, lalu: { tayang: 0, klik: 0 } }; v[Number(h.baru) ? 'kini' : 'lalu'] = { tayang: Number(h.tayang), klik: Number(h.klik) }; w.set(h.id, v); }
	const saran = susunSaran(milik, aturan, { stok: new Map(stok.map((/** @type {any} */ p) => [String(p.id), { nama: p.nama, stok: Number(p.stok) }])), pekan: w, naikTerakhir: new Set(naik.map((/** @type {any} */ n) => n.id)) });
	let dijalankan = 0;
	for (const s of saran) {
		await kueri("INSERT INTO ads_saran (unit_id, kampanye_id, jenis, aksi, nilai, lama, alasan, tanggal, waktu) VALUES (?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE alasan = IF(status IN ('baru','gagal'), VALUES(alasan), alasan), nilai = IF(status IN ('baru','gagal'), VALUES(nilai), nilai), lama = IF(status IN ('baru','gagal'), VALUES(lama), lama), aksi = IF(status IN ('baru','gagal'), VALUES(aksi), aksi)", [unitId, s.id, s.jenis, s.aksi, s.nilai, s.lama, s.alasan.slice(0, 300), hariIni, nowSqlWIB()]);
		if (!setelan.otomatis || !aturan[s.jenis].otomatis || (s.aksi !== 'jeda' && s.aksi !== 'anggaran')) continue;
		const [b] = await kueri('SELECT id, status, aksi FROM ads_saran WHERE kampanye_id = ? AND jenis = ? AND tanggal = ?', [s.id, s.jenis, hariIni]);
		if (!b || !['baru', 'gagal'].includes(b.status) || b.aksi !== s.aksi) continue;
		try {
			const h = await ubahKampanye(unitId, { id: s.id, aksi: s.aksi, nilai: s.nilai ?? undefined, lama: s.lama }, { oleh: 'autopilot', sebab: s.alasan });
			await kueri("UPDATE ads_saran SET status = 'jalan' WHERE id = ?", [b.id]);
			if (h.sudah) continue;
			dijalankan++;
			await kueri("INSERT INTO riwayat_aksi (user_id, unit_id, pesan, tipe, waktu) SELECT user_id, id, ?, 'info', ? FROM unit_bisnis WHERE id = ?", [`Autopilot iklan: ${h.pesan} ${s.alasan}`.slice(0, 500), nowSqlWIB(), unitId]);
		} catch (e) {
			await kueri("UPDATE ads_saran SET status = 'gagal' WHERE id = ?", [b.id]);
			if (!(e instanceof IklanError)) log.api.error({ err: e }, '[Iklan] Autopilot');
		}
	}
	return { saran: saran.length, dijalankan };
}

/** @param {number} unitId */
export const daftarSaran = async (unitId) => { await pastikanTabelIklan(); return (await kueri("SELECT s.id, s.jenis, s.aksi, s.nilai, s.lama, s.alasan, s.status, s.waktu, c.nama, c.platform FROM ads_saran s JOIN ads_kampanye c ON c.id = s.kampanye_id WHERE s.unit_id = ? AND s.status IN ('baru','gagal','jalan') AND s.tanggal >= ? ORDER BY s.status = 'jalan', s.id DESC LIMIT 50", [unitId, geser(todayStrWIB(), -6)])).map((/** @type {any} */ s) => ({ ...s, nilai: s.nilai == null ? null : Number(s.nilai), lama: s.lama == null ? null : Number(s.lama) })); };
/** Pemilik menyetujui atau menolak saran. @param {number} unitId @param {unknown} id @param {boolean} setuju @param {number} userId */
export async function jawabSaran(unitId, id, setuju, userId) {
	await pastikanTabelIklan();
	const [s] = await kueri("SELECT * FROM ads_saran WHERE id = ? AND unit_id = ? AND status IN ('baru','gagal')", [Number(id) || 0, unitId]);
	if (!s) throw new IklanError('Saran ini sudah tidak berlaku.', 404);
	if (!setuju || s.aksi === 'segarkan') { await kueri("UPDATE ads_saran SET status = 'tolak' WHERE id = ?", [s.id]); return 'Saran disembunyikan.'; }
	const h = await ubahKampanye(unitId, { id: s.kampanye_id, aksi: s.aksi, nilai: s.nilai == null ? undefined : Number(s.nilai), lama: s.lama == null ? null : Number(s.lama) }, { oleh: 'pemilik', userId, sebab: s.alasan });
	await kueri("UPDATE ads_saran SET status = 'jalan' WHERE id = ?", [s.id]);
	return h.pesan;
}
/** Usul pindah anggaran; total tidak berubah. @param {any[]} baris @param {number} batasNaik persen */
export const usulPindah = (baris, batasNaik) => pindahAnggaran(baris, Math.min(20, batasNaik));
/** @param {number} unitId @param {number} userId */
export async function jalankanPindah(unitId, userId) {
	const hariIni = todayStrWIB(), usul = usulPindah((await labaIklan(unitId, { dari: geser(hariIni, -14), sampai: geser(hariIni, -1) })).baris, (await bacaSetelan(unitId)).batasNaik);
	if (!usul.length) throw new IklanError('Keadaannya sudah berubah. Tidak ada anggaran yang perlu dipindah.', 409);
	// Yang turun didahulukan supaya total tidak pernah melewati batas
	for (const u of usul) await ubahKampanye(unitId, { id: u.id, aksi: 'anggaran', nilai: u.baru, lama: u.lama }, { oleh: 'pemilik', userId, sebab: 'Pindah anggaran dari iklan yang rugi ke yang untung' });
	return `Anggaran ${usul.length} iklan sudah disesuaikan.`;
}

/** Akun yang perlu ditarik datanya. */
export const akunUntukSinkron = async () => { await pastikanTabelIklan(); return (await kueri("SELECT id, unit_id FROM ads_koneksi WHERE status = 'AKTIF' ORDER BY sinkron IS NOT NULL, sinkron LIMIT 500")).map((/** @type {any} */ k) => ({ id: k.id, unitId: k.unit_id })); };
/** @param {number} id */
export async function sinkronSatu(id) {
	const [k] = await kueri("SELECT * FROM ads_koneksi WHERE id = ? AND status = 'AKTIF'", [id]);
	if (!k) return { lewat: true };
	try { return await sinkronkan(k); } catch (e) { if (e instanceof IklanError) return { galat: e.message }; throw e; }
}
