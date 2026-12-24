import { error, fail } from '@sveltejs/kit';
import { log } from '$lib/server/logger';
import { pesanAman } from '$lib/server/pesanAman';
import { nowSqlWIB, todayStrWIB } from '$lib/server/dateUtils';
import { bacaRentang, bacaRupiah } from '$lib/server/analisisLanding';
import { produkUnit } from '$lib/server/landingPage';
import { db } from '$lib/server/drizzle';
import { MAKS_CSV, bacaLaporan, bacaTeks } from '$lib/iklan/csv.js';
import { IklanError, kueri } from '$lib/server/iklan/tabel.js';
import { unitMilikSaya } from '$lib/server/iklan/unit.js';
import { geser, labaIklan, produkLayak } from '$lib/server/iklan/laba.js';
import { daftarKoneksi, masukkanCsv, pasangAkun, pilihanAkun, putuskan, segarkanData } from '$lib/server/iklan/koneksi.js';
import { anggaranAktif, bacaSetelan, kaitkan, simpanBatas, ubahKampanye } from '$lib/server/iklan/kendali.js';
import { bacaAturan, daftarSaran, jalankanAutopilot, jalankanPindah, jawabSaran, simpanAturan, usulPindah } from '$lib/server/iklan/autopilot.js';
import { daftarCatatan } from '$lib/server/iklan/catatan.js';
import { alamatBalik } from '$lib/server/iklan/koneksi.js';

const TAB = ['laba', 'kampanye', 'autopilot', 'koneksi', 'riwayat'];
export const load = async ({ params, cookies, url, depends }) => {
	depends('iklan:data');
	try {
		const unit = await unitMilikSaya(cookies, params.slug), tab = TAB.includes(url.searchParams.get('tab') || '') ? String(url.searchParams.get('tab')) : 'laba', hariIni = todayStrWIB(), rentang = bacaRentang(url.searchParams);
		const [koneksi, setelan] = await Promise.all([daftarKoneksi(unit.id), bacaSetelan(unit.id)]);
		const dasar = { unit: { id: unit.id, slug: unit.slug, namaUnit: unit.namaUnit }, tab, hariIni, rentang, koneksi, setelan, sekarang: Date.now(), laba: null, layak: null, produk: null, saran: null, aturan: null, pindah: null, aktif: null, catatan: null, pilih: null, balik: null };
		if (tab === 'laba') { const [laba, layak, saran] = await Promise.all([labaIklan(unit.id, rentang), produkLayak(unit.id), daftarSaran(unit.id)]); return { ...dasar, laba, layak, saran }; }
		if (tab === 'kampanye') { const [laba, produk, aktif] = await Promise.all([labaIklan(unit.id, rentang), produkUnit(db, unit.id), anggaranAktif(unit.id)]); return { ...dasar, laba, aktif, produk: produk.map((p) => ({ id: String(p.id), nama: p.nama })) }; }
		if (tab === 'autopilot') {
			const [saran, aturan, aktif, l] = await Promise.all([daftarSaran(unit.id), bacaAturan(unit.id), anggaranAktif(unit.id), labaIklan(unit.id, { dari: geser(hariIni, -14), sampai: geser(hariIni, -1) })]);
			return { ...dasar, saran, aturan, aktif, pindah: usulPindah(l.baris, setelan.batasNaik) };
		}
		if (tab === 'riwayat') return { ...dasar, catatan: await daftarCatatan(unit.id) };
		const p = url.searchParams.get('pilih'), perlu = koneksi.find((k) => k.platform === p && (k.status === 'PILIH' || k.status === 'AKTIF')) || koneksi.find((k) => k.status === 'PILIH');
		/** @type {any} */ let pilih = null;
		if (perlu) try { pilih = { platform: perlu.platform, akun: await pilihanAkun(unit.id, perlu.platform) }; } catch (e) { if (!(e instanceof IklanError)) throw e; pilih = { platform: perlu.platform, akun: [], galat: e.message }; }
		return { ...dasar, pilih, balik: Object.fromEntries(koneksi.map((k) => [k.platform, alamatBalik(k.platform, url.origin)])) };
	} catch (e) {
		if (e instanceof IklanError) throw error(e.status, e.message);
		log.api.error({ err: e }, '[Iklan] Gagal memuat');
		throw error(500, 'Data iklan gagal dimuat. Coba lagi sebentar.');
	}
};

/** @param {string} nama @param {(u: { id: number, slug: string, userId: number }, d: Record<string, string>, f: FormData) => Promise<any>} kerja @returns {import('@sveltejs/kit').Action} */
const aksi = (nama, kerja) => async ({ request, params, cookies }) => {
	try {
		const unit = await unitMilikSaya(cookies, params.slug), f = await request.formData();
		const d = Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, String(v).slice(0, 300)]));
		const h = await kerja(unit, d, f);
		return { success: true, aksi: nama, pesan: typeof h === 'string' ? h : 'Tersimpan.' };
	} catch (err) {
		if (err instanceof IklanError) return fail(err.status, { aksi: nama, error: err.message });
		log.api.error({ err }, `[Iklan] ${nama}`);
		return fail(500, { aksi: nama, error: 'Gagal: ' + pesanAman(err) });
	}
};
const angka = (/** @type {string} */ v) => { const n = bacaRupiah(v); return Number.isFinite(n) ? n : NaN; };
export const actions = {
	ubah: aksi('ubah', async (u, d) => (await ubahKampanye(u.id, { id: Number(d.id), aksi: /** @type {any} */ (d.aksi), nilai: d.nilai ? angka(d.nilai) : undefined, lama: d.lama ? Number(d.lama) : null, yakin: d.yakin === '1' }, { oleh: 'pemilik', userId: u.userId })).pesan),
	kaitkan: aksi('kaitkan', (u, d) => kaitkan(u.id, /** @type {any} */ (d))),
	batas: aksi('batas', (u, d) => simpanBatas(u.id, { batasHarian: angka(d.batasHarian), batasNaik: Number(d.batasNaik) }, u.userId)),
	aturan: aksi('aturan', (u, d) => simpanAturan(u.id, d, u.userId)),
	saran: aksi('saran', (u, d) => jawabSaran(u.id, d.id, d.jawab === 'ya', u.userId)),
	pindah: aksi('pindah', (u) => jalankanPindah(u.id, u.userId)),
	akun: aksi('akun', async (u, d) => { const h = await pasangAkun(u.id, d.platform, d.akun, u.userId); return `Akun terhubung. ${h.kampanye} iklan dan ${h.hari} catatan harian sudah ditarik.`; }),
	segarkan: aksi('segarkan', async (u, d) => { const h = await segarkanData(u.id, d.platform); return `Data terbaru sudah ditarik: ${h.kampanye} iklan.`; }),
	periksa: aksi('periksa', async (u) => {
		const aktif = (await daftarKoneksi(u.id)).filter((/** @type {any} */ k) => k.status === 'AKTIF');
		if (!aktif.length) throw new IklanError('Hubungkan akun iklan dulu.', 409);
		const gagal = (await Promise.all(aktif.map((/** @type {any} */ k) => segarkanData(u.id, k.platform).then(() => '', (e) => (e instanceof IklanError ? (e.status === 429 ? '' : e.message) : Promise.reject(e)))))).filter(Boolean);
		const h = await jalankanAutopilot(u.id);
		return `Selesai diperiksa. ${h.saran ? `${h.saran} saran` : 'Tidak ada saran baru'}${h.dijalankan ? `, ${h.dijalankan} sudah dijalankan Autopilot` : ''}.${gagal.length ? ` ${gagal.join(' ')}` : ''}`;
	}),
	putus: aksi('putus', async (u, d) => { await putuskan(u.id, d.platform, u.userId); return 'Koneksi diputus dan izinnya dihapus dari server.'; }),
	csv: aksi('csv', async (u, d, f) => {
		const b = f.get('berkas');
		if (!(b instanceof File) || !b.size) throw new IklanError('Pilih berkas CSV-nya dulu.');
		if (b.size > MAKS_CSV) throw new IklanError('Berkasnya terlalu besar. Paling besar 4 MB.', 413);
		const l = bacaLaporan(bacaTeks(new Uint8Array(await b.arrayBuffer())), todayStrWIB());
		if (l.galat) throw new IklanError(l.galat);
		const h = await masukkanCsv(u.id, d.platform, l, u.userId);
		return `${h.kampanye} iklan dan ${h.hari} catatan harian masuk.${h.dilewati ? ` ${h.dilewati} baris dilewati karena tidak lengkap.` : ''}${h.dirata ? ' Laporannya tidak dirinci per hari, jadi biayanya dibagi rata.' : ''}`;
	})
};
