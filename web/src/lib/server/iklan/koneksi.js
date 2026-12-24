/** Koneksi akun iklan: izin, token terenkripsi, dan penarikan data. */
import { env } from '$env/dynamic/private';
import { decrypt, encrypt } from '$lib/server/crypto.js';
import { nowSqlWIB, todayStrWIB } from '$lib/server/dateUtils';
import { rapiKunci } from '$lib/landing/asal.js';
import crypto from 'crypto';
import { ADAPTER, adapter } from './platform.js';
import { PlatformError } from './panggil.js';
import { IklanError, denganKunci, kueri, pastikanTabelIklan } from './tabel.js';
import { catat } from './catatan.js';
import { geser } from './laba.js';

const MENIT = 60000;
/** Cookie izin hanya dikirim ke alamat balik ini, bukan ke seluruh aplikasi. */
export const JALUR_KEMBALI = '/api/iklan/kembali';
/** Alamat balik harus sama persis dengan yang didaftarkan di platform. @param {string} platform @param {string} asal */
export const alamatBalik = (platform, asal) => `${(env.IKLAN_ASAL || asal).replace(/\/$/, '')}/api/iklan/kembali/${platform}`;
const angka = (/** @type {unknown} */ v) => (/^\d{1,30}$/.test(String(v ?? '')) ? String(v) : '');

/** Koneksi untuk halaman: tanpa token sama sekali. @param {number} unitId */
export async function daftarKoneksi(unitId) {
	await pastikanTabelIklan();
	const b = await kueri('SELECT platform, status, akun_id, akun_nama, zona, galat, sinkron, habis FROM ads_koneksi WHERE unit_id = ?', [unitId]);
	return Object.entries(ADAPTER).map(([p, a]) => { const k = b.find((/** @type {any} */ x) => x.platform === p); return { platform: p, siap: a.siap(), status: k?.status ?? null, akunId: k?.akun_id ?? '', akunNama: k?.akun_nama ?? '', galat: k?.galat ?? '', sinkron: k?.sinkron ? Number(k.sinkron) : null, habis: k?.habis && p === 'meta' ? Number(k.habis) : null }; });
}

/** Simpan izin yang baru diberikan; akun iklannya dipilih di langkah berikutnya. @param {number} unitId @param {string} platform @param {{ token: string, segar: string | null, habis: number | null }} t */
export async function simpanIzin(unitId, platform, t) {
	await pastikanTabelIklan();
	const token = encrypt(t.token), segar = t.segar ? encrypt(t.segar) : null;
	if (!token || (t.segar && !segar)) throw new IklanError('Kunci enkripsi server belum diatur, jadi izin tidak disimpan.', 500);
	await kueri(`INSERT INTO ads_koneksi (unit_id, platform, status, token, segar, habis, dibuat) VALUES (?,?,'PILIH',?,?,?,?)
		ON DUPLICATE KEY UPDATE status = 'PILIH', token = VALUES(token), segar = VALUES(segar), habis = VALUES(habis), galat = ''`, [unitId, platform, token, segar, t.habis, nowSqlWIB()]);
}

/** Kunci akses yang masih berlaku. Hanya dipakai di server. @param {any} k baris ads_koneksi @returns {Promise<{ token: string, akun: string, induk: string }>} */
export async function kunciAkses(k) {
	const a = adapter(k.platform), kunci = { akun: k.akun_id, induk: k.induk_id };
	const token = decrypt(k.token);
	const mati = async (/** @type {string} */ pesan) => { await kueri("UPDATE ads_koneksi SET status = 'PUTUS', galat = ? WHERE id = ?", [pesan, k.id]); return new IklanError(pesan, 409); };
	if (!token) throw await mati('Izin tersimpan tidak bisa dibuka. Hubungkan ulang akun iklannya.');
	if (!k.habis || Number(k.habis) - Date.now() > 5 * MENIT) return { token, ...kunci };
	if (!a.segarkan) { if (Number(k.habis) > Date.now()) return { token, ...kunci }; throw await mati('Izin akun iklan sudah habis masa berlakunya. Hubungkan ulang.'); }
	const segar = decrypt(k.segar);
	if (!segar) throw await mati('Izin tersimpan tidak bisa dibuka. Hubungkan ulang akun iklannya.');
	try {
		const t = await a.segarkan(segar);
		await kueri('UPDATE ads_koneksi SET token = ?, habis = ? WHERE id = ?', [encrypt(t.token), t.habis, k.id]);
		return { token: t.token, ...kunci };
	} catch (e) { if (e instanceof PlatformError && e.jenis === 'token') throw await mati(e.message); throw e; }
}
/** @param {number} unitId @param {unknown} platform @param {string[]} [status] */
export async function koneksiUnit(unitId, platform, status = ['AKTIF']) {
	adapter(platform);
	await pastikanTabelIklan();
	const [k] = await kueri('SELECT * FROM ads_koneksi WHERE unit_id = ? AND platform = ?', [unitId, platform]);
	if (!k || !status.includes(k.status)) throw new IklanError('Akun iklan belum terhubung.', 409);
	return k;
}

/** Akun iklan yang bisa dipilih. @param {number} unitId @param {unknown} platform */
export async function pilihanAkun(unitId, platform) {
	const k = await koneksiUnit(unitId, platform, ['PILIH', 'AKTIF']);
	return (await adapter(platform).daftarAkun((await kunciAkses(k)).token)).slice(0, 200).map((a) => ({ ...a, bisa: a.aktif && a.mata === 'IDR', kenapa: !a.aktif ? 'Akun ini sedang tidak aktif' : a.mata !== 'IDR' ? `Mata uangnya ${a.mata.slice(0, 5) || 'tidak diketahui'}; baru rupiah yang didukung` : '' }));
}
/** @param {number} unitId @param {unknown} platform @param {unknown} akunId @param {number} userId */
export async function pasangAkun(unitId, platform, akunId, userId) {
	const id = angka(akunId), k = await koneksiUnit(unitId, platform, ['PILIH', 'AKTIF']);
	const a = (await pilihanAkun(unitId, platform)).find((x) => x.id === id);
	if (!a) throw new IklanError('Akun iklan itu tidak ada di daftar akunmu.');
	if (!a.bisa) throw new IklanError(a.kenapa);
	// Akun yang sama di dua unit akan menghitung biaya yang sama dua kali
	const [lain] = await kueri("SELECT u.nama_unit nama FROM ads_koneksi x JOIN unit_bisnis u ON u.id = x.unit_id WHERE x.platform = ? AND x.akun_id = ? AND x.unit_id <> ? AND x.status = 'AKTIF' AND u.user_id = ?", [platform, id, unitId, userId]);
	if (lain) throw new IklanError(`Akun iklan ini sudah dipakai unit ${lain.nama}. Putuskan di sana dulu supaya biayanya tidak terhitung dua kali.`, 409);
	if (k.akun_id && k.akun_id !== id) await kueri('DELETE FROM ads_kampanye WHERE koneksi_id = ?', [k.id]); // data akun sebelumnya
	await kueri("UPDATE ads_koneksi SET status = 'AKTIF', akun_id = ?, akun_nama = ?, induk_id = ?, zona = ?, galat = '', sinkron = NULL, sinkron_mulai = NULL WHERE id = ?", [id, a.nama.slice(0, 150), angka(a.induk), a.zona.slice(0, 64), k.id]);
	await catat({ unitId, userId, platform: String(platform), oleh: 'pemilik', aksi: 'hubung', nama: a.nama, hasil: 'berhasil' });
	return sinkronkan({ ...k, status: 'AKTIF', akun_id: id, induk_id: angka(a.induk), sinkron: null });
}
/** Token dihapus; riwayat biaya tetap ada supaya laporan lama tidak berubah. @param {number} unitId @param {unknown} platform @param {number} userId */
export async function putuskan(unitId, platform, userId) {
	const k = await koneksiUnit(unitId, platform, ['PILIH', 'AKTIF', 'PUTUS']);
	await kueri(`UPDATE ads_koneksi SET status = ?, token = NULL, segar = NULL, habis = NULL, galat = '' WHERE id = ?`, [k.akun_id ? 'LEPAS' : 'BARU', k.id]);
	await catat({ unitId, userId, platform: String(platform), oleh: 'pemilik', aksi: 'putus', nama: k.akun_nama, hasil: 'berhasil' });
}

const kunciNama = (/** @type {string} */ nama) => `csv:${crypto.createHash('sha256').update(nama).digest('hex').slice(0, 32)}`;
/** Baris kampanye dari platform ke tabel. Kode promo yang diisi sendiri tidak ditimpa. @param {any} k @param {import('./platform.js').Kampanye[]} daftar */
export async function simpanKampanye(k, daftar) {
	if (!daftar.length) return;
	const kini = nowSqlWIB(), bersih = daftar.map((c) => ({ ...c, nama: c.nama.replace(/[\u0000-\u001f]/g, ' ').slice(0, 200) }));
	// Kampanye yang dulu masuk lewat CSV tanpa nomor disatukan, supaya biayanya tidak dobel
	const csv = new Set((await kueri("SELECT luar_id FROM ads_kampanye WHERE koneksi_id = ? AND luar_id LIKE 'csv:%'", [k.id])).map((/** @type {any} */ c) => c.luar_id));
	for (const c of bersih) if (csv.has(kunciNama(c.nama))) await kueri('UPDATE IGNORE ads_kampanye SET luar_id = ? WHERE koneksi_id = ? AND luar_id = ?', [c.luarId, k.id, kunciNama(c.nama)]);
	const isi = bersih.map((c) => [k.unit_id, k.id, k.platform, c.luarId.slice(0, 64), c.nama, c.status, c.statusAsli.slice(0, 60), c.tujuan.slice(0, 60), c.anggaran, c.anggaranDi, c.anggaranRef.slice(0, 120), rapiKunci(c.nama), kini]);
	for (let i = 0; i < isi.length; i += 200) await kueri(`INSERT INTO ads_kampanye (unit_id, koneksi_id, platform, luar_id, nama, status, status_asli, tujuan, anggaran, anggaran_di, anggaran_ref, utm, diperbarui) VALUES ?
		ON DUPLICATE KEY UPDATE utm = IF(utm_sendiri = 1, utm, VALUES(utm)), dijeda_oleh = IF(VALUES(status) = 'AKTIF', '', dijeda_oleh), ${['nama', 'status', 'status_asli', 'tujuan', 'anggaran', 'anggaran_di', 'anggaran_ref', 'diperbarui'].map((x) => `${x} = VALUES(${x})`).join(', ')}`, [isi.slice(i, i + 200)]);
}
/** @param {any} k @param {import('./platform.js').Harian[]} harian */
async function simpanHarian(k, harian) {
	const id = new Map((await kueri('SELECT id, luar_id FROM ads_kampanye WHERE koneksi_id = ?', [k.id])).map((/** @type {any} */ c) => [c.luar_id, c.id]));
	const isi = harian.filter((h) => id.has(h.luarId) && /^\d{4}-\d\d-\d\d$/.test(h.tanggal)).map((h) => [id.get(h.luarId), h.tanggal, k.unit_id, h.biaya, h.tayang, h.klik, h.konversi, h.nilai]);
	for (let i = 0; i < isi.length; i += 500) await kueri('INSERT INTO ads_harian (kampanye_id, tanggal, unit_id, biaya, tayang, klik, konversi, nilai) VALUES ? ON DUPLICATE KEY UPDATE biaya = VALUES(biaya), tayang = VALUES(tayang), klik = VALUES(klik), konversi = VALUES(konversi), nilai = VALUES(nilai)', [isi.slice(i, i + 500)]);
	return isi.length;
}

/** Tarik kampanye dan angka harian. Pertama kali 90 hari; berikutnya 8 hari terakhir karena platform masih mengoreksi angkanya. @param {any} k baris ads_koneksi */
export const sinkronkan = (k) => denganKunci(`sinkron:${k.id}`, async () => {
	const a = adapter(k.platform);
	await kueri('UPDATE ads_koneksi SET sinkron_mulai = ? WHERE id = ?', [Date.now(), k.id]);
	try {
		const kunci = await kunciAkses(k), hariIni = todayStrWIB();
		const harian = await a.harian(kunci, geser(hariIni, k.sinkron ? -7 : -89), hariIni);
		const daftar = await a.kampanye(kunci); // status dibaca paling akhir supaya tidak menimpa perubahan yang baru saja dibuat
		await simpanKampanye(k, daftar);
		// Kampanye yang sudah dihapus di platform tidak lagi muncul sebagai aktif, tetapi biayanya tetap tercatat
		const ada = daftar.map((c) => c.luarId);
		await kueri(`UPDATE ads_kampanye SET status = 'HILANG', anggaran_ref = '' WHERE koneksi_id = ? AND luar_id NOT LIKE 'csv:%'${ada.length ? ' AND luar_id NOT IN (?)' : ''}`, ada.length ? [k.id, ada] : [k.id]);
		// Angka milik kampanye terhapus yang belum pernah tercatat tetap disimpan supaya total biayanya benar
		const asing = [...new Set(harian.map((h) => h.luarId))].filter((x) => !ada.includes(x) && /^\d+$/.test(x));
		for (const x of asing) await kueri("INSERT IGNORE INTO ads_kampanye (unit_id, koneksi_id, platform, luar_id, nama, status, diperbarui) VALUES (?,?,?,?,?,'HILANG',?)", [k.unit_id, k.id, k.platform, x, `Kampanye terhapus ${x}`, nowSqlWIB()]);
		const n = await simpanHarian(k, harian);
		await kueri("UPDATE ads_koneksi SET sinkron = ?, galat = '' WHERE id = ?", [Date.now(), k.id]);
		return { kampanye: daftar.length, hari: n };
	} catch (e) {
		const pesan = e instanceof IklanError ? e.message : 'Data gagal ditarik. Akan dicoba lagi otomatis.';
		await kueri(`UPDATE ads_koneksi SET galat = ?${e instanceof PlatformError && e.jenis === 'token' ? ", status = 'PUTUS'" : ''} WHERE id = ?`, [pesan.slice(0, 200), k.id]);
		throw e;
	}
});
/** Tombol segarkan: paling sering 2 menit sekali per akun. @param {number} unitId @param {unknown} platform */
export async function segarkanData(unitId, platform) {
	const k = await koneksiUnit(unitId, platform);
	if (k.sinkron_mulai && Date.now() - Number(k.sinkron_mulai) < 2 * MENIT) throw new IklanError('Datanya baru saja ditarik. Coba lagi dua menit lagi.', 429);
	return sinkronkan(k);
}

/** Masukkan laporan CSV yang sudah dibaca. @param {number} unitId @param {unknown} platform @param {ReturnType<typeof import('$lib/iklan/csv.js').bacaLaporan>} l @param {number} userId */
export async function masukkanCsv(unitId, platform, l, userId) {
	const p = String(platform); adapter(p);
	await pastikanTabelIklan();
	await kueri("INSERT IGNORE INTO ads_koneksi (unit_id, platform, status, dibuat) VALUES (?,?,'CSV',?)", [unitId, p, nowSqlWIB()]);
	const [k] = await kueri('SELECT * FROM ads_koneksi WHERE unit_id = ? AND platform = ?', [unitId, p]);
	if (['AKTIF', 'PILIH'].includes(k.status)) throw new IklanError('Akun ini sudah terhubung, jadi datanya masuk sendiri. Berkas CSV tidak diperlukan.', 409);
	return denganKunci(`sinkron:${k.id}`, async () => {
		const kampanye = new Map(l.baris.map((b) => [b.id || kunciNama(b.nama), b.nama]));
		if (kampanye.size > 1000) throw new IklanError('Berkasnya memuat lebih dari 1.000 kampanye.');
		for (const [luar, nama] of kampanye) await kueri("INSERT INTO ads_kampanye (unit_id, koneksi_id, platform, luar_id, nama, status, utm, diperbarui) VALUES (?,?,?,?,?,'CSV',?,?) ON DUPLICATE KEY UPDATE nama = VALUES(nama)", [unitId, k.id, p, luar, nama, rapiKunci(nama), nowSqlWIB()]);
		const n = await simpanHarian(k, l.baris.map((b) => ({ ...b, luarId: b.id || kunciNama(b.nama), nilai: 0 })));
		if (!k.akun_id && k.status !== 'CSV') await kueri("UPDATE ads_koneksi SET status = 'CSV' WHERE id = ?", [k.id]);
		await catat({ unitId, userId, platform: p, oleh: 'pemilik', aksi: 'csv', nama: `${kampanye.size} kampanye, ${n} baris harian`, hasil: 'berhasil' });
		return { kampanye: kampanye.size, hari: n, dilewati: l.dilewati, dirata: l.dirata };
	});
}
