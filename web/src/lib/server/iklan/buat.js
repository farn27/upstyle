/** Membuat iklan Meta dari aplikasi. Semua pilihan diperiksa ulang di server, dan hasilnya selalu dijeda. */
import { alamatToko } from '$lib/server/landingPage';
import { db } from '$lib/server/drizzle';
import { rapiKunci, tautanIklan } from '$lib/landing/asal.js';
import { TOMBOL } from '$lib/iklan/teks.js';
import { rupiah } from '$lib/landing/analisis/hitung.js';
import { nowSqlWIB, todayStrWIB } from '$lib/server/dateUtils';
import { catat, hasilCatatan } from './catatan.js';
import { bacaSetelan, ANGGARAN_MAKS } from './kendali.js';
import { koneksiUnit, kunciAkses, simpanKampanye } from './koneksi.js';
import { isiFoto } from './media.js';
import { buatIklanMeta, cariTempatMeta, halamanMeta, meta } from './meta.js';
import { IklanError, denganKunci, kueri } from './tabel.js';

/** @param {number} unitId */
export async function halamanIklan(unitId) { return halamanMeta(await kunciAkses(await koneksiUnit(unitId, 'meta'))); }
/** @param {number} unitId @param {unknown} q */
export async function cariTempat(unitId, q) {
	const s = String(q ?? '').replace(/[^\p{L}\s'-]/gu, ' ').trim().slice(0, 50);
	return s.length < 3 ? [] : cariTempatMeta(await kunciAkses(await koneksiUnit(unitId, 'meta')), s);
}

/** @param {number} unitId @param {any} d @param {{ userId: number, asal: string }} o */
export async function buatIklan(unitId, d, o) {
	const teks = (/** @type {unknown} */ v, /** @type {number} */ n) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n);
	const nama = teks(d.nama, 100), anggaran = Number(d.anggaran), judul = teks(d.judul, 60), isi = teks(d.teks, 1500), tiket = String(d.tiket ?? '');
	if (nama.length < 3) throw new IklanError('Beri nama iklannya, minimal 3 huruf.');
	if (!Number.isInteger(anggaran) || anggaran < 20000 || anggaran > ANGGARAN_MAKS) throw new IklanError('Anggaran harian minimal Rp 20.000, dalam rupiah bulat.');
	if (!judul || isi.length < 5) throw new IklanError('Judul dan teks iklan harus diisi.');
	if (!Object.hasOwn(TOMBOL, String(d.tombol))) throw new IklanError('Pilih tulisan tombolnya.');
	if (!/^[0-9a-f-]{36}$/.test(tiket)) throw new IklanError('Muat ulang halaman ini lalu coba lagi.');
	const umurMin = Number(d.umurMin ?? 18), umurMax = Number(d.umurMax ?? 65);
	if (!Number.isInteger(umurMin) || !Number.isInteger(umurMax) || umurMin < 18 || umurMax > 65 || umurMin > umurMax) throw new IklanError('Rentang umur harus antara 18 dan 65 tahun.');
	const kelamin = [1, 2].includes(Number(d.kelamin)) ? [Number(d.kelamin)] : [];
	const tempat = (Array.isArray(d.tempat) ? d.tempat : []).slice(0, 20).map((/** @type {any} */ t) => ({ kunci: String(t?.kunci ?? ''), jenis: String(t?.jenis ?? '') }));
	if (tempat.some((/** @type {any} */ t) => !/^\d{1,20}$/.test(t.kunci) || !['city', 'region'].includes(t.jenis))) throw new IklanError('Daerahnya belum benar. Pilih dari daftar.');
	const setelan = await bacaSetelan(unitId);
	if (setelan.batasHarian == null) throw new IklanError('Tetapkan dulu batas anggaran harian di tab Pengaman.', 409);
	if (anggaran > setelan.batasHarian) throw new IklanError(`Anggarannya melewati batas harianmu ${rupiah(setelan.batasHarian)}.`, 422);
	const [h] = await kueri('SELECT page_slug alamat, is_active aktif FROM landing_pages WHERE id = ? AND unit_id = ?', [Number(d.landing) || 0, unitId]);
	if (!h) throw new IklanError('Pilih halaman tujuan iklannya.');
	if (!Number(h.aktif)) throw new IklanError('Halaman tujuannya belum terbit. Terbitkan dulu di Landing Page.');
	const produk = String(d.produk ?? '').slice(0, 50) || null;
	if (produk && !(await kueri('SELECT id FROM products WHERE id = ? AND unit_id = ? AND deleted_at IS NULL', [produk, unitId])).length) throw new IklanError('Produk tidak ditemukan.', 404);
	const gambar = await isiFoto(unitId, d.foto);

	return denganKunci(`buat:${unitId}`, async () => {
		// Tombol yang tertekan dua kali tidak membuat dua iklan
		const [dulu] = await kueri("SELECT hasil FROM ads_catatan WHERE unit_id = ? AND aksi = 'buat' AND sebelum = ? AND hasil <> 'gagal'", [unitId, tiket]);
		if (dulu) throw new IklanError('Iklan ini sudah dibuat. Lihat di tab Kampanye.', 409);
		const [hari] = await kueri("SELECT COUNT(*) n FROM ads_catatan WHERE unit_id = ? AND aksi = 'buat' AND waktu >= ?", [unitId, todayStrWIB()]);
		if (Number(hari.n) >= 20) throw new IklanError('Sudah 20 iklan dibuat hari ini. Lanjutkan besok.', 429);
		const k = await koneksiUnit(unitId, 'meta'), kunci = await kunciAkses(k), halaman = await halamanMeta(kunci), page = halaman.find((x) => x.id === String(d.halamanFb));
		if (!page) throw new IklanError('Pilih Halaman Facebook yang dipakai beriklan.');
		// Kode promo unik supaya hasilnya tidak tercampur dengan iklan lain
		let utm = rapiKunci(nama, 70) || 'iklan';
		if ((await kueri('SELECT id FROM ads_kampanye WHERE unit_id = ? AND utm = ? LIMIT 1', [unitId, utm])).length) utm = `${utm}-${tiket.slice(0, 5)}`;
		const id = await catat({ unitId, userId: o.userId, nama, platform: 'meta', oleh: 'pemilik', aksi: 'buat', sebelum: tiket, sesudah: anggaran, hasil: 'proses' });
		try {
			const { luarId } = await buatIklanMeta(kunci, { nama, anggaran, halamanId: page.id, tautan: tautanIklan(`${o.asal}/w/lp/${h.alamat}`, { sumber: 'facebook', media: 'iklan', kampanye: utm, konten: 'foto-1' }), teks: isi, judul, deskripsi: teks(d.deskripsi, 60), tombol: String(d.tombol), gambar, tempat, umurMin, umurMax, kelamin });
			await hasilCatatan(id, 'berhasil');
			try { await simpanKampanye(k, (await meta.kampanye(kunci)).filter((c) => c.luarId === luarId)); } catch { /* masuk saat sinkron berikutnya */ }
			await kueri("INSERT INTO ads_kampanye (unit_id, koneksi_id, platform, luar_id, nama, status, anggaran, anggaran_di, anggaran_ref, utm, utm_sendiri, produk_id, diperbarui) VALUES (?,?,'meta',?,?,'JEDA',?,'kampanye',?,?,1,?,?) ON DUPLICATE KEY UPDATE utm = VALUES(utm), utm_sendiri = 1, produk_id = VALUES(produk_id)", [unitId, k.id, luarId, nama, anggaran, luarId, utm, produk, nowSqlWIB()]);
			return `${nama} sudah dibuat di akun Meta dalam keadaan dijeda. Periksa, lalu aktifkan bila sudah siap.`;
		} catch (e) { await hasilCatatan(id, 'gagal', e instanceof IklanError ? e.message : 'Galat server'); throw e; }
	}, 2);
}
/** @param {number} unitId */
export const tujuanIklan = async (unitId) => ({ toko: await alamatToko(db, unitId), halaman: await kueri('SELECT id, title judul, page_slug alamat FROM landing_pages WHERE unit_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 100', [unitId]) });
