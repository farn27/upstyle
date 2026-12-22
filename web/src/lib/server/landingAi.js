/**
 * Asisten AI landing page: membuat halaman dari cerita usaha, dan mengubah halaman lewat perintah.
 * Aturan isi dan operasinya di $lib/landing/asisten.js; di sini hanya data, jatah, dan panggilan ke model.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { landingPages, products, unitBisnis, users } from '$lib/server/schema';
import { bacaJsonAI, groqChatCompletion, GroqError, pesanGalatAI } from '$lib/server/groq';
import { redis } from '$lib/server/redis';
import { cekKuotaAI, checkRateLimit } from '$lib/server/rateLimit';
import { batasAsistenHalaman, getPlanLimits } from '$lib/server/planLimits';
import { LandingError, alamatUnik, produkUnit } from '$lib/server/landingPage';
import { nowSqlWIB, todayStrWIB } from '$lib/server/dateUtils';
import { rapikan } from '$lib/landing/model.js';
import { rupiah } from '$lib/landing/alat.js';
import { GAYA_GERAK, terapkanGerak } from '$lib/landing/gerak.js';
import { TEMPLATE, dokumenTemplate } from '$lib/landing/template.js';
import { bacaOperasi, calonTemplate, isiDataAsli, pesanPerintah, pesanPilih, pesanTulis, terapkanOperasi, terapkanTulisan } from '$lib/landing/asisten.js';

/** @typedef {import('drizzle-orm/mysql2').MySql2Database<any>} Db */
const MODEL = 'llama-3.3-70b-versatile'; // dipetakan ke model terkuat yang aktif di groq.js

/** Unit milik pengguna ini, atau galat yang ramah. @param {Db} db @param {number | null} userId @param {string} slug */
export async function unitUntukAI(db, userId, slug) {
	if (!userId) throw new LandingError('Sesi berakhir. Login ulang di tab lain.', 401);
	const [u] = await db.select({ id: unitBisnis.id, slug: unitBisnis.slug, namaUnit: unitBisnis.namaUnit, kategori: unitBisnis.kategori, alamat: unitBisnis.alamat, telepon: unitBisnis.telepon }).from(unitBisnis).where(and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, userId))).limit(1);
	if (!u) throw new LandingError('Unit tidak ditemukan', 404);
	return u;
}
/** @param {Db} db @param {number} userId @param {'buat' | 'ubah'} apa */
async function cekJatah(db, userId, apa) {
	const umum = await cekKuotaAI(userId);
	if (!umum.allowed) throw new LandingError(umum.pesan, 429);
	const [u] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
	const batas = batasAsistenHalaman(u?.role)[apa];
	const j = await checkRateLimit({ key: String(userId), prefix: `rl:ai:lp:${apa}`, limit: batas, windowSec: 86400 });
	if (!j.allowed) await kembalikan(userId, apa); // percobaan yang ditolak tidak memperpanjang tunggunya
	if (!j.allowed) throw new LandingError(`Jatah ${apa === 'buat' ? 'membuat halaman' : 'perintah'} AI paket ${getPlanLimits(u?.role).planName} sudah habis untuk hari ini (${batas} kali). ${apa === 'buat' ? 'Kamu tetap bisa memakai template.' : 'Kamu tetap bisa mengubahnya sendiri.'}`, 429);
	return j.remaining;
}
/** Jatah tidak terpakai bila AI gagal menjawab. @param {number} userId @param {'buat' | 'ubah'} apa */
const kembalikan = async (userId, apa) => { try { await redis?.zpopmax(`rl:ai:lp:${apa}:${userId}`); } catch { /* jatahnya kembali sendiri besok */ } };

/** @param {any[]} messages @param {{ jenis: string, max_tokens: number, temperature: number, fetchFn?: typeof fetch }} o */
async function tanya(messages, { jenis, max_tokens, temperature, fetchFn }) {
	try {
		const r = await groqChatCompletion({ messages, model: MODEL, temperature, max_tokens, response_format: { type: 'json_object' }, jenis, ...(fetchFn ? { fetchFn } : {}) });
		const j = bacaJsonAI(r?.choices?.[0]?.message?.content);
		if (!j || typeof j !== 'object') throw new LandingError('Jawaban AI tidak bisa dibaca. Coba lagi, atau tulis perintahnya lebih pendek.', 502);
		return j;
	} catch (e) {
		if (e instanceof GroqError) throw new LandingError(pesanGalatAI(e), e.status === 429 ? 429 : 503);
		throw e;
	}
}

/** Produk yang dipilih pemilik; tanpa pilihan, produk terbaru. @param {Db} db @param {number} unitId @param {unknown} ids */
async function produkPilihan(db, unitId, ids) {
	const n = [...new Set((Array.isArray(ids) ? ids : []).map((x) => String(x ?? '').slice(0, 64)).filter(Boolean))].slice(0, 24);
	if (!n.length) return { produk: await produkUnit(db, unitId, 12), dipilih: false };
	const baris = await db.select({ id: products.id, nama: products.nama, hargaJual: products.hargaJual, foto: products.foto }).from(products)
		.where(and(eq(products.unitId, unitId), inArray(products.id, n), eq(products.status, 'active'), eq(products.jenis, 'BARANG_JADI'), isNull(products.deletedAt)));
	return { produk: n.flatMap((id) => baris.filter((b) => b.id === id)), dipilih: baris.length > 0 };
}
const ceritaAman = (/** @type {unknown} */ v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 1500);

/**
 * Langkah 1: pilih template. Bila AI sedang tidak bisa, pilih dari kesamaan kata.
 * @param {Db} db @param {{ userId: number, unit: any, cerita: unknown, produkIds: unknown, fetchFn?: typeof fetch }} p
 */
export async function pilihTemplate(db, { userId, unit, cerita, produkIds, fetchFn }) {
	const c = ceritaAman(cerita), { produk } = await produkPilihan(db, unit.id, produkIds);
	if (c.length < 8 && !produk.length) throw new LandingError('Ceritakan usahamu sedikit, misalnya apa yang dijual dan siapa pembelinya.');
	// Jatah halaman dipotong di langkah 2; batas ini hanya mencegah langkah 1 dipanggil berulang-ulang
	const umum = await cekKuotaAI(userId);
	const j0 = umum.allowed ? await checkRateLimit({ key: String(userId), prefix: 'rl:ai:lp:pilih', limit: 120, windowSec: 86400 }) : umum;
	if (!j0.allowed) throw new LandingError(umum.pesan || 'Terlalu banyak permintaan hari ini. Coba lagi besok.', 429);
	const calon = calonTemplate(TEMPLATE, `${c} ${unit.namaUnit} ${unit.kategori || ''} ${produk.map((x) => x.nama).join(' ')}`);
	/** @type {any} */
	let j = null;
	try { j = await tanya(pesanPilih({ calon, usaha: unit.namaUnit, cerita: c, produk }), { jenis: 'lp-pilih', max_tokens: 200, temperature: 0.2, fetchFn }); } catch (e) { if (!(e instanceof LandingError)) throw e; }
	const t = calon.find((x) => x.kunci === j?.template) || calon[0];
	return { template: t.kunci, nama: t.nama, animasi: GAYA_GERAK.some((g) => g.kunci && g.kunci === j?.animasi) ? j.animasi : 'elegan', judul: String(j?.judul || '').trim().slice(0, 80) || t.nama };
}

/**
 * Langkah 2: isi template dengan data asli dan tulisan AI, lalu simpan sebagai draf.
 * @param {Db} db @param {{ userId: number, unit: any, cerita: unknown, produkIds: unknown, template: unknown, animasi?: unknown, judul?: unknown, fetchFn?: typeof fetch }} p
 */
export async function buatHalamanAI(db, { userId, unit, cerita, produkIds, template, animasi, judul, fetchFn }) {
	const t = TEMPLATE.find((x) => x.kunci === template && x.kunci !== 'kosong');
	if (!t) throw new LandingError('Template tidak dikenal');
	const c = ceritaAman(cerita), { produk, dipilih } = await produkPilihan(db, unit.id, produkIds);
	if (c.length < 8 && !produk.length) throw new LandingError('Ceritakan usahamu sedikit, misalnya apa yang dijual dan siapa pembelinya.');
	await cekJatah(db, userId, 'buat');
	const asli = isiDataAsli(dokumenTemplate(t.kunci, unit.namaUnit), { produk, dipilih, alamat: String(unit.alamat || '').trim(), telepon: unit.telepon || '' });
	const { messages, peta } = pesanTulis({ ...asli, usaha: unit.namaUnit, cerita: c, produk });
	const j = await tanya(messages, { jenis: 'lp-buat', max_tokens: 3600, temperature: 0.6, fetchFn }).catch(async (e) => { await kembalikan(userId, 'buat'); throw e; });
	const sumber = [unit.namaUnit, c, unit.alamat, ...produk.map((x) => `${x.nama} ${rupiah(x.hargaJual)}`)].join(' ; ');
	const h = terapkanTulisan(asli.dok, j, peta, sumber);
	if (!h.ditulis) await kembalikan(userId, 'buat');
	if (!h.ditulis) throw new LandingError('Jawaban AI tidak bisa dipakai. Coba lagi, atau pakai templatenya dulu.', 502);
	terapkanGerak(h.dok, GAYA_GERAK.some((g) => g.kunci === animasi) ? String(animasi) : 'elegan');
	const title = String(judul || '').trim().slice(0, 200) || t.nama;
	const [b] = await db.insert(landingPages).values({ unitId: unit.id, title, pageSlug: await alamatUnik(db, `${unit.namaUnit} ${title}`), contentJson: rapikan(h.dok), templateId: t.kunci, isActive: false, createdAt: nowSqlWIB() });
	return { id: b.insertId, ditulis: h.ditulis, perluCek: h.perluCek };
}

/**
 * Perintah pemilik → operasi yang sudah diperiksa. Penerapannya di editor, supaya perubahan yang dibuat sambil menunggu tidak hilang.
 * @param {Db} db @param {{ userId: number, unit: any, perintah: unknown, dok: any, pilih?: unknown, riwayat?: any, fetchFn?: typeof fetch }} p
 */
export async function perintahHalaman(db, { userId, unit, perintah, dok, pilih, riwayat, fetchFn }) {
	const p = String(perintah ?? '').replace(/\s+/g, ' ').trim().slice(0, 1200);
	if (p.length < 3) throw new LandingError('Tulis dulu apa yang mau diubah.');
	const d = rapikan(dok);
	if (!d.bagian.length) throw new LandingError('Halaman masih kosong. Tambah satu blok dulu, atau buat halaman baru dengan AI.');
	const sisa = await cekJatah(db, userId, 'ubah');
	const produk = await produkUnit(db, unit.id, 25);
	const lama = (Array.isArray(riwayat) ? riwayat : []).slice(-4).map((x) => ({ perintah: String(x?.perintah ?? ''), ringkas: String(x?.ringkas ?? '') }));
	const { messages, peta } = pesanPerintah({ dok: d, perintah: p, pilih: typeof pilih === 'string' ? pilih : null, usaha: unit.namaUnit, produk, riwayat: lama, hariIni: todayStrWIB() });
	const j = await tanya(messages, { jenis: 'lp-ubah', max_tokens: 3000, temperature: 0.4, fetchFn }).catch(async (e) => { await kembalikan(userId, 'ubah'); throw e; });
	const h = bacaOperasi(j, peta), sumber = [unit.namaUnit, ...produk.map((x) => `${x.nama} ${rupiah(x.hargaJual)}`)].join(' ; ');
	// Dicoba dulu di sini: kalau tidak ada yang bisa diterapkan, editor tidak perlu menyentuh halaman
	const coba = terapkanOperasi(d, h.operasi, { sumber, perintah: p });
	return { operasi: coba.ubahan.length ? h.operasi : [], sumber, ringkas: h.ringkas, tanya: h.tanya, catatan: coba.ubahan.length ? [] : coba.catatan, sisa };
}
