/**
 * Landing page milik unit — SATU logika untuk editor web, halaman publik, dan API aplikasi HP.
 *
 * content_json = dokumen yang TERBIT + { draf, rev }. Perubahan di editor masuk ke `draf`, jadi pengunjung iklan
 * tidak pernah melihat halaman setengah jadi; `draf` baru menggantikan yang terbit saat pemilik menekan Terbitkan.
 */
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { landingPages, marketingLeads, products, ecommerceSettings, unitBisnis, riwayatAksi } from '$lib/server/schema';
import { slugDasar } from '$lib/server/unitBaru';
import { nowSqlWIB, todayStrWIB } from '$lib/server/dateUtils';
import { tandaiBerubah } from '$lib/server/cacheVersi';
import { redis } from '$lib/server/redis';
import { halaman, keV2, rapikan, semuaElemen } from '$lib/landing/model.js';
import { dokumenTemplate, cariTemplate } from '$lib/landing/template.js';

/** @typedef {import('drizzle-orm/mysql2').MySql2Database<any>} Db */

export class LandingError extends Error {
	/** @param {string} pesan @param {number} [status] */
	constructor(pesan, status = 400) {
		super(pesan);
		this.name = 'LandingError';
		this.status = status;
	}
}

export const BATAS_ISI = 1_500_000;

/** @param {any} v */
const objek = (v) => {
	if (typeof v === 'string') { try { return JSON.parse(v) || {}; } catch { return {}; } }
	return v && typeof v === 'object' ? v : {};
};
/** Dokumen terbit dari baris tabel. @param {any} baris */
export const dokTerbit = (baris) => keV2(objek(baris.contentJson));
/** Dokumen untuk editor: draf bila ada. @param {any} baris */
export const dokEditor = (baris) => { const c = objek(baris.contentJson); return keV2(c.draf || c); };
/** @param {any} baris */
export const infoIsi = (baris) => { const c = objek(baris.contentJson); return { adaDraf: Boolean(c.draf), rev: Number(c.rev) || 0 }; };

/** Drizzle membungkus galat MySQL di `cause`. @param {any} e */
const duplikat = (e) => e?.code === 'ER_DUP_ENTRY' || e?.cause?.code === 'ER_DUP_ENTRY';

/** Halaman milik unit ini, atau 404. @param {Db} db @param {number} unitId @param {unknown} id */
export async function halamanMilik(db, unitId, id) {
	const n = Number(id);
	const baris = Number.isInteger(n) && n > 0 ? (await db.select().from(landingPages).where(and(eq(landingPages.id, n), eq(landingPages.unitId, unitId))).limit(1))[0] : null;
	if (!baris) throw new LandingError('Halaman tidak ditemukan', 404);
	return baris;
}

/** @param {Db} db @param {string} pageSlug */
const slugTerpakai = async (db, pageSlug) => (await db.select({ id: landingPages.id }).from(landingPages).where(eq(landingPages.pageSlug, pageSlug)).limit(1))[0];

/** Alamat unik se-server; bila sudah dipakai diberi akhiran. @param {Db} db @param {unknown} teks */
export async function alamatUnik(db, teks) {
	const dasar = slugDasar(String(teks || '')).slice(0, 80).replace(/^unit$/, 'halaman');
	let s = dasar;
	for (let i = 0; i < 6 && (await slugTerpakai(db, s)); i++) s = `${dasar}-${Math.random().toString(36).slice(2, 6)}`;
	return s;
}

/** @param {Db} db @param {{ unitId: number, judul: string, alamat?: string, template?: string, namaUnit?: string }} p */
export async function buatHalaman(db, { unitId, judul, alamat, template = 'kontak', namaUnit }) {
	const title = String(judul || '').trim().slice(0, 200);
	if (!title) throw new LandingError('Nama halaman wajib diisi');
	const kunci = cariTemplate(template)?.kunci || 'kontak';
	const pageSlug = await alamatUnik(db, alamat || title);
	const [h] = await db.insert(landingPages).values({ unitId, title, pageSlug, contentJson: rapikan(dokumenTemplate(kunci, namaUnit)), templateId: kunci, isActive: false, createdAt: nowSqlWIB() });
	return { id: h.insertId, pageSlug, title };
}

/** Salinan halaman (sebagai draf yang belum terbit). @param {Db} db @param {number} unitId @param {unknown} id */
export async function gandakanHalaman(db, unitId, id) {
	const asal = await halamanMilik(db, unitId, id);
	const title = `${asal.title} (salinan)`.slice(0, 200);
	const pageSlug = await alamatUnik(db, `${asal.pageSlug}-salinan`);
	const [h] = await db.insert(landingPages).values({ unitId, title, pageSlug, contentJson: dokEditor(asal), templateId: asal.templateId, isActive: false, createdAt: nowSqlWIB() });
	return { id: h.insertId };
}

/**
 * Simpan dari editor. aksi 'draf' = simpan otomatis, 'terbit' = tayangkan, 'tarik' = sembunyikan, 'buang' = kembali ke versi terbit.
 * rev menjaga dua tab/perangkat tidak saling menimpa tanpa sadar.
 * @param {Db} db @param {number} unitId @param {unknown} id @param {{ aksi: string, dok?: any, judul?: string, alamat?: string, rev?: number }} p
 */
export async function simpanHalaman(db, unitId, id, { aksi, dok, judul, alamat, rev }) {
	/** @type {any} isi yang benar-benar terbit, untuk riwayat versi */
	let terbit = null;
	const hasil = await db.transaction(async (/** @type {any} */ tx) => {
		const [baris] = await tx.select().from(landingPages).where(and(eq(landingPages.id, Number(id) || 0), eq(landingPages.unitId, unitId))).for('update');
		if (!baris) throw new LandingError('Halaman tidak ditemukan', 404);
		const lama = objek(baris.contentJson);
		const revLama = Number(lama.rev) || 0;
		if (rev != null && Number(rev) !== revLama) throw new LandingError('Halaman ini sudah diubah dari tab atau perangkat lain. Muat ulang untuk melihat versi terbaru.', 409);

		/** @type {any} */
		const ubah = {};
		if (judul !== undefined) {
			const t = String(judul).trim().slice(0, 200);
			if (t) ubah.title = t;
		}
		if (alamat !== undefined) {
			const s = slugDasar(alamat);
			if (!/[a-z0-9]/i.test(String(alamat))) throw new LandingError('Alamat halaman harus berisi huruf atau angka');
			if (s !== baris.pageSlug) {
				if (await slugTerpakai(tx, s)) throw new LandingError('Alamat ini sudah dipakai, coba yang lain', 409);
				ubah.pageSlug = s;
			}
		}
		if (aksi === 'tarik') ubah.isActive = false;
		if (aksi === 'buang') ubah.contentJson = { ...keV2(lama), draf: null, rev: revLama + 1 };
		if (aksi === 'terbit') {
			ubah.isActive = true;
			ubah.contentJson = { ...(dok ? rapikan(dok) : keV2(lama.draf || lama)), draf: null, rev: revLama + 1 };
			terbit = ubah.contentJson;
		} else if (aksi === 'draf' && dok) {
			ubah.contentJson = { ...keV2(lama), draf: rapikan(dok), rev: revLama + 1 };
		}
		if (Object.keys(ubah).length) {
			try {
				await tx.update(landingPages).set(ubah).where(eq(landingPages.id, baris.id));
			} catch (e) {
				if (duplikat(e)) throw new LandingError('Alamat ini sudah dipakai, coba yang lain', 409);
				throw e;
			}
		}
		const isi = ubah.contentJson || lama;
		return { rev: Number(isi.rev) || 0, adaDraf: Boolean(isi.draf), isActive: ubah.isActive ?? Boolean(baris.isActive), pageSlug: ubah.pageSlug || baris.pageSlug, title: ubah.title || baris.title };
	});
	if (aksi === 'terbit' || aksi === 'draf') await simpanVersi(Number(id), aksi, terbit || dok);
	return hasil;
}


/** @param {Db} db @param {number} unitId @param {unknown} id */
export async function hapusHalaman(db, unitId, id) {
	const baris = await halamanMilik(db, unitId, id);
	await db.delete(landingPages).where(eq(landingPages.id, baris.id));
	await redis?.del(kunciLihat(baris.id), kunciVersi(baris.id)).catch(() => {});
}

// ── Riwayat versi & blok simpanan (Redis, seperti kunjungan: tanpa ubah skema database) ──
const kunciVersi = (/** @type {number} */ id) => `lp:versi:${id}`;
const kunciBlok = (/** @type {number} */ unitId) => `lp:blok:${unitId}`;
const JEDA_VERSI = 600, MAKS_VERSI = 25, MAKS_BLOK = 60;

/** Satu versi tiap kali terbit, dan paling sering satu per 10 menit dari simpan otomatis. @param {number} id @param {string} aksi @param {any} dok */
async function simpanVersi(id, aksi, dok) {
	if (!redis || !dok) return;
	try {
		if (aksi !== 'terbit' && !(await redis.set(`lp:jeda:${id}`, 1, { nx: true, ex: JEDA_VERSI }))) return;
		const kini = Date.now();
		await redis.hset(kunciVersi(id), { [`${kini}-${aksi}`]: JSON.stringify(rapikan(dok)) });
		const semua = (/** @type {string[]} */ (await redis.hkeys(kunciVersi(id))) || []).sort();
		if (semua.length > MAKS_VERSI) await redis.hdel(kunciVersi(id), ...semua.slice(0, semua.length - MAKS_VERSI));
		await redis.expire(kunciVersi(id), 180 * 86400);
	} catch { /* riwayat versi tidak boleh menggagalkan penyimpanan */ }
}
/** @param {Db} db @param {number} unitId @param {unknown} id */
export async function daftarVersi(db, unitId, id) {
	const b = await halamanMilik(db, unitId, id);
	if (!redis) return [];
	const k = /** @type {string[]} */ ((await redis.hkeys(kunciVersi(b.id))) || []);
	return k.sort().reverse().map((x) => ({ id: x, waktu: Number(x.split('-')[0]), jenis: x.split('-')[1] }));
}
/** @param {Db} db @param {number} unitId @param {unknown} id @param {string} versi */
export async function isiVersi(db, unitId, id, versi) {
	const b = await halamanMilik(db, unitId, id);
	const isi = /^\d+-\w+$/.test(versi) ? await redis?.hget(kunciVersi(b.id), versi) : null;
	if (!isi) throw new LandingError('Versi ini sudah tidak tersimpan', 404);
	return rapikan(objek(isi));
}
/** @param {number} unitId */
export async function blokUnit(unitId) {
	const h = /** @type {Record<string, any>} */ ((await redis?.hgetall(kunciBlok(unitId))) || {});
	return Object.entries(h).map(([id, v]) => { const o = objek(v); return { id, nama: String(o.nama || 'Blok'), isi: rapikan(halaman([o.isi])).bagian[0] }; }).sort((a, b) => b.id.localeCompare(a.id));
}
/** @param {number} unitId @param {unknown} nama @param {any} isi satu section */
export async function simpanBlok(unitId, nama, isi) {
	if (!redis) throw new LandingError('Penyimpanan blok sedang tidak tersedia', 503);
	if (!Array.isArray(isi?.kolom)) throw new LandingError('Section tidak valid');
	if ((await redis.hlen(kunciBlok(unitId))) >= MAKS_BLOK) throw new LandingError(`Paling banyak ${MAKS_BLOK} blok. Hapus yang tidak dipakai dulu.`);
	const b = { id: Date.now().toString(36), nama: String(nama || '').trim().slice(0, 60) || 'Blok saya', isi: rapikan(halaman([isi])).bagian[0] };
	await redis.hset(kunciBlok(unitId), { [b.id]: JSON.stringify({ nama: b.nama, isi: b.isi }) });
	return b;
}
/** @param {number} unitId @param {unknown} id */
export const hapusBlok = async (unitId, id) => { await redis?.hdel(kunciBlok(unitId), String(id)); };

const syaratProduk = (/** @type {number} */ unitId) => and(eq(products.unitId, unitId), eq(products.status, 'active'), eq(products.jenis, 'BARANG_JADI'), isNull(products.deletedAt));
const kolomProduk = { id: products.id, nama: products.nama, hargaJual: products.hargaJual, foto: products.foto, stok: products.stok };

/** Produk yang boleh dilihat pengunjung: aktif saja, tanpa harga modal. @param {Db} db @param {number} unitId @param {number} [batas] */
export const produkUnit = (db, unitId, batas = 200) => db.select(kolomProduk).from(products).where(syaratProduk(unitId)).orderBy(desc(products.createdAt), desc(products.id)).limit(batas);

/** @param {Db} db @param {number} unitId @returns {Promise<string | null>} */
export async function alamatToko(db, unitId) {
	const [t] = await db.select({ s: ecommerceSettings.domainSlug, a: ecommerceSettings.isActive }).from(ecommerceSettings).where(eq(ecommerceSettings.unitId, unitId)).limit(1);
	return t?.a ? t.s : null;
}

/** Produk & toko hanya diambil bila halaman memakainya. @param {Db} db @param {number} unitId @param {any} dok */
export async function dataPublik(db, unitId, dok) {
	const semua = semuaElemen(dok);
	const el = semua.filter((e) => e.jenis === 'produk');
	const ids = [...new Set(el.filter((e) => e.data.sumber === 'pilih').flatMap((e) => e.data.ids.map(String)))].filter(Boolean);
	const baru = el.some((e) => e.data.sumber !== 'pilih');
	const [a, b, toko] = await Promise.all([
		baru ? produkUnit(db, unitId, 24) : [],
		ids.length ? db.select(kolomProduk).from(products).where(and(syaratProduk(unitId), inArray(products.id, ids))) : [],
		el.length || semua.some((e) => e.data.aksi?.jenis === 'toko') ? alamatToko(db, unitId) : null
	]);
	const ada = new Set(a.map((p) => p.id));
	return { produk: [...a, ...b.filter((p) => !ada.has(p.id))], toko };
}

/**
 * Kiriman formulir pengunjung → marketing_leads. Susunan isian dibaca dari halaman yang terbit, bukan dari kiriman.
 * @param {Db} db @param {any} baris landing_pages @param {FormData} data
 */
export async function terimaFormulir(db, baris, data) {
	const id = String(data.get('elemen') || '');
	const el = semuaElemen(dokTerbit(baris)).find((e) => e.jenis === 'formulir' && e.id === id);
	if (!el) throw new LandingError('Formulir ini sudah berubah. Muat ulang halaman lalu coba lagi.', 409);
	if (String(data.get('situs') || '')) return { id, robot: true }; // isian jebakan hanya diisi robot

	/** @type {any} */
	const lead = { firstName: '', email: '', phone: '' };
	const catatan = [];
	for (const [i, f] of el.data.kolom.entries()) {
		const v = data.getAll(`f${i}`).map(String).join(', ').trim().slice(0, 2000);
		if (f.wajib && !v) throw new LandingError(`${f.label || 'Isian'} wajib diisi`);
		if (!v) continue;
		if (f.jenis === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new LandingError('Alamat email belum benar');
		if (f.jenis === 'telepon' && v.replace(/\D/g, '').length < 8) throw new LandingError('Nomor telepon belum benar');
		if (f.jenis === 'nama' && !lead.firstName) lead.firstName = v.slice(0, 100);
		else if (f.jenis === 'email' && !lead.email && v.length <= 100) lead.email = v;
		else if (f.jenis === 'telepon' && !lead.phone && v.length <= 30) lead.phone = v;
		else catatan.push(`${f.label || 'Isian'}: ${v}`);
	}
	if (!lead.firstName && !lead.email && !lead.phone && !catatan.length) throw new LandingError('Isi formulirnya dulu, ya');
	const asal = String(data.get('asal') || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 300);
	if (asal) catatan.push(`Asal iklan: ${asal}`);

	await db.insert(marketingLeads).values({ landingPageId: baris.id, firstName: lead.firstName || null, email: lead.email || null, phone: lead.phone || null, notes: catatan.join('\n').slice(0, 10000) || null, createdAt: nowSqlWIB() });
	const [u] = await db.select({ userId: unitBisnis.userId, slug: unitBisnis.slug }).from(unitBisnis).where(eq(unitBisnis.id, baris.unitId)).limit(1);
	if (u) {
		// Pemberitahuan & penyegaran daftar leads tidak boleh menggagalkan data yang sudah masuk
		await db.insert(riwayatAksi).values({ userId: u.userId, unitId: baris.unitId, pesan: `Kontak baru dari halaman "${baris.title}"${lead.firstName ? `: ${lead.firstName}` : ''}`, kategori: 'MARKETING', tipe: 'success', link: `/ecommerce/${u.slug}/marketing/${u.slug}/leads` }).catch(() => {});
		await tandaiBerubah({ userId: u.userId, slug: u.slug });
	}
	return { id, robot: false };
}

// ── Kunjungan (Redis; hilang/galatnya Redis tidak mengganggu halaman) ────────
const kunciLihat = (/** @type {number} */ id) => `lp:lihat:${id}`;

/** @param {number} id */
export async function catatKunjungan(id) {
	if (!redis) return;
	await redis.hincrby(kunciLihat(id), todayStrWIB(), 1).catch(() => {});
}

/** Kunjungan dan kontak per halaman. @param {Db} db @param {number[]} ids @returns {Promise<Record<number, { lihat: number | null, kontak: number }>>} */
export async function statistikHalaman(db, ids) {
	if (!ids.length) return {};
	const [kontak, lihat] = await Promise.all([
		db.select({ id: marketingLeads.landingPageId, n: sql`count(*)` }).from(marketingLeads).where(inArray(marketingLeads.landingPageId, ids)).groupBy(marketingLeads.landingPageId),
		Promise.all(ids.map(async (id) => {
			if (!redis) return null;
			try {
				const h = await redis.hgetall(kunciLihat(id));
				return Object.values(h || {}).reduce((/** @type {number} */ a, b) => a + (Number(b) || 0), 0);
			} catch { return null; }
		}))
	]);
	return Object.fromEntries(ids.map((id, i) => [id, { lihat: lihat[i], kontak: Number(kontak.find((k) => k.id === id)?.n) || 0 }]));
}
