/** Pustaka foto dan video iklan. Isi berkas diperiksa dari byte-nya, bukan dari nama atau jenis yang disebut browser. */
import { env } from '$env/dynamic/private';
import crypto from 'crypto';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import { basename, join } from 'path';
import sharp from 'sharp';
import { nowSqlWIB } from '$lib/server/dateUtils';
import { isSupabaseConfigured, uploadToSupabase } from '$lib/server/storage.js';
import { IklanError, kueri, pastikanTabelIklan } from './tabel.js';

/** Batas badan permintaan di Vercel 4,5 MB; disisakan untuk kolom lain. */
export const MAKS_UNGGAH = 4 * 1024 * 1024, MAKS_MEDIA = 200;
const FOLDER = () => join(process.cwd(), 'static', 'uploads', 'products');
const awalan = () => `${String(env.SUPABASE_URL || '').replace(/\/$/, '')}/storage/v1/object/public/products/`;

/** @param {Buffer} b @returns {'mp4' | 'webm' | null} */
export const jenisVideo = (b) => (b.length > 1000 && b.toString('latin1', 4, 8) === 'ftyp' ? 'mp4' : b.length > 1000 && b.readUInt32BE(0) === 0x1a45dfa3 ? 'webm' : null);

/** Gambar ditulis ulang menjadi JPEG bersih: ukuran wajar, tanpa data lokasi, tanpa isi tersembunyi. @param {Buffer} isi */
export async function bersihkanGambar(isi) {
	try {
		const g = sharp(isi, { limitInputPixels: 50e6, animated: false }), m = await g.metadata();
		if (!['jpeg', 'png', 'webp'].includes(m.format || '')) throw 0;
		const { data, info } = await g.rotate().resize(2048, 2048, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#fff' }).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer({ resolveWithObject: true });
		if (info.width < 200 || info.height < 200) throw new IklanError('Gambarnya terlalu kecil. Minimal 200 x 200 piksel.');
		return { isi: data, lebar: info.width, tinggi: info.height };
	} catch (e) { if (e instanceof IklanError) throw e; throw new IklanError('Berkas ini bukan gambar JPG, PNG, atau WebP yang bisa dibaca.'); }
}
/** @param {Buffer} isi @param {string} ext @param {string} mime */
async function taruh(isi, ext, mime) {
	const nama = `iklan-${Date.now()}-${crypto.randomBytes(10).toString('hex')}.${ext}`;
	if (isSupabaseConfigured()) return { berkas: nama, url: (await uploadToSupabase(isi, nama, mime, 'products').catch((/** @type {Error} */ e) => { console.error('simpan media iklan:', String(e.message).slice(0, 200)); throw new IklanError('Penyimpanan server menolak berkas ini. Unduh dulu hasilnya ke perangkatmu, lalu beri tahu pengelola aplikasi.', 502); })).url };
	await mkdir(FOLDER(), { recursive: true });
	await writeFile(join(FOLDER(), nama), isi);
	return { berkas: nama, url: `/uploads/products/${nama}` };
}
/** @param {string} berkas */
async function buang(berkas) {
	if (!/^iklan-\d+-[0-9a-f]{20}\.(jpg|mp4|webm)$/.test(berkas)) return;
	if (isSupabaseConfigured()) await fetch(`${String(env.SUPABASE_URL).replace(/\/$/, '')}/storage/v1/object/products/${berkas}`, { method: 'DELETE', headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` }, signal: AbortSignal.timeout(10000) }).catch(() => {});
	else await unlink(join(FOLDER(), berkas)).catch(() => {});
}
/** @param {number} unitId */
async function cekPenuh(unitId) {
	await pastikanTabelIklan();
	const [n] = await kueri('SELECT COUNT(*) n FROM ads_media WHERE unit_id = ?', [unitId]);
	if (Number(n.n) >= MAKS_MEDIA) throw new IklanError(`Pustaka sudah berisi ${MAKS_MEDIA} berkas. Hapus yang lama dulu.`, 409);
}
const judulAman = (/** @type {unknown} */ v) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);

/** @param {number} unitId @param {Buffer} isi @param {{ judul?: unknown, asal?: 'unggah' | 'studio' | 'ai' }} o */
export async function simpanFoto(unitId, isi, o = {}) {
	await cekPenuh(unitId);
	const g = await bersihkanGambar(isi), t = await taruh(g.isi, 'jpg', 'image/jpeg');
	const r = await kueri("INSERT INTO ads_media (unit_id, jenis, asal, url, berkas, judul, lebar, tinggi, ukuran, dibuat) VALUES (?,'foto',?,?,?,?,?,?,?,?)", [unitId, o.asal || 'studio', t.url, t.berkas, judulAman(o.judul), g.lebar, g.tinggi, g.isi.length, nowSqlWIB()]);
	return { id: r.insertId, url: t.url, lebar: g.lebar, tinggi: g.tinggi };
}
/** @param {number} unitId @param {Buffer} isi @param {{ judul?: unknown, asal?: 'unggah' | 'studio' | 'ai', lebar?: unknown, tinggi?: unknown, detik?: unknown }} o */
export async function simpanVideo(unitId, isi, o = {}) {
	await cekPenuh(unitId);
	const ext = jenisVideo(isi);
	if (!ext) throw new IklanError('Berkas ini bukan video MP4 atau WebM.');
	const n = (/** @type {unknown} */ v, /** @type {number} */ m) => Math.max(0, Math.min(m, Math.round(Number(v)) || 0)), t = await taruh(isi, ext, `video/${ext}`);
	const r = await kueri("INSERT INTO ads_media (unit_id, jenis, asal, url, berkas, judul, lebar, tinggi, detik, ukuran, dibuat) VALUES (?,'video',?,?,?,?,?,?,?,?,?)", [unitId, o.asal || 'studio', t.url, t.berkas, judulAman(o.judul), n(o.lebar, 8000), n(o.tinggi, 8000), n(o.detik, 600), isi.length, nowSqlWIB()]);
	return { id: r.insertId, url: t.url };
}
/** @param {number} unitId */
export const daftarMedia = async (unitId) => { await pastikanTabelIklan(); return kueri('SELECT id, jenis, asal, url, judul, lebar, tinggi, detik, ukuran, dibuat FROM ads_media WHERE unit_id = ? ORDER BY id DESC LIMIT ?', [unitId, MAKS_MEDIA]); };
/** @param {number} unitId @param {unknown} id */
export async function hapusMedia(unitId, id) {
	await pastikanTabelIklan();
	const [m] = await kueri('SELECT id, berkas FROM ads_media WHERE id = ? AND unit_id = ?', [Number(id) || 0, unitId]);
	if (!m) throw new IklanError('Berkas tidak ditemukan.', 404);
	await kueri('DELETE FROM ads_media WHERE id = ? AND unit_id = ?', [m.id, unitId]);
	await buang(m.berkas);
}
/** Isi berkas foto milik unit ini. Alamatnya disusun dari nama berkas sendiri, bukan dari kolom url. @param {number} unitId @param {unknown} id */
export async function isiFoto(unitId, id) {
	await pastikanTabelIklan();
	const [m] = await kueri("SELECT berkas FROM ads_media WHERE id = ? AND unit_id = ? AND jenis = 'foto'", [Number(id) || 0, unitId]);
	if (!m) throw new IklanError('Pilih foto dari pustaka dulu.');
	try {
		if (!isSupabaseConfigured()) return await readFile(join(FOLDER(), basename(m.berkas)));
		const r = await fetch(awalan() + encodeURIComponent(m.berkas), { signal: AbortSignal.timeout(15000), redirect: 'error' });
		if (!r.ok) throw 0;
		return Buffer.from(await r.arrayBuffer());
	} catch { throw new IklanError('Fotonya tidak bisa dibaca dari penyimpanan. Unggah ulang.', 502); }
}
