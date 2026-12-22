/** Alat bersama untuk menulis template. Satu template = tema + susunan blok; isinya contoh yang wajar, bukan klaim. */
import { halaman } from '../model.js';
import { warnaKontras } from '../alat.js';

/** @typedef {{ kunci: string, nama: string, untuk: string, jelas: string, buat: (o?: { nama?: string }) => any }} Template */

export const isian = (/** @type {string} */ label, /** @type {string} */ jenis, wajib = false, /** @type {any} */ lain = {}) => ({ label, jenis, wajib, isian: '', pilihan: '', ...lain });
export const wa = (/** @type {string} */ pesan) => ({ jenis: 'wa', nilai: '', pesan });
export const ke = (/** @type {string} */ nilai) => ({ jenis: 'jangkar', nilai, pesan: '' });
/** Isi yang sah dibiarkan apa adanya, tidak dihitung sebagai contoh. @param {any} e */
export const polos = (e) => { delete e.c; return e; };
export const siram = { mengambang: true, nomor: '', pesan: 'Halo, saya lihat halamanmu dan mau tanya' };

/** Pertanyaan formulir setengah lebar. @param {string} label @param {string} jenis @param {boolean} [wajib] @param {string} [pilihan] dipisah koma */
export const q = (label, jenis, wajib = false, pilihan = '') => isian(label, jenis, wajib, { separuh: !['panjang', 'radio', 'banyak'].includes(jenis), pilihan: pilihan.split(', ').join('\n') });
/** Formulir: nama dan WhatsApp selalu ada. @param {string} tombol @param {any[]} [tambah] @param {any} [lain] */
export const form = (tombol, tambah = [], lain = {}) => ({ kolom: [isian('Nama', 'nama', true, { separuh: true }), isian('Nomor WhatsApp', 'telepon', true, { separuh: true, isian: '08…' }), ...tambah], tombol, ...lain });

/** @param {[string, string, string, string, string, string, string, number]} t utama, aksen, teks, latar, lembut, huruf isi, huruf judul, sudut */
const jadiTema = ([utama, aksen, teks, latar, lembut, font, fontJudul, sudut]) => ({ utama, aksen, teks, latar, lembut, font, fontJudul, sudut });

/**
 * @param {string} kunci @param {string} nama @param {string} untuk @param {string} jelas
 * @param {[string, string, string, string, string, string, string, number]} tema
 * @param {(o: { nama?: string }) => any[]} susun
 * @param {{ tanpaWa?: boolean }} [lain] @returns {Template}
 */
export const t = (kunci, nama, untuk, jelas, tema, susun, lain = {}) => ({
	kunci, nama, untuk, jelas,
	buat: (o = {}) => {
		const h = halaman(susun(o), jadiTema(tema));
		// Di tema gelap warna teksnya terang, jadi kaki halaman memakai latar halaman supaya tidak menyilaukan
		if (warnaKontras(tema[3]) === '#ffffff') for (const b of h.bagian) if (b.gaya.latar === 'teks') Object.assign(b.gaya, { latar: 'latar', teks: 'teks' });
		return lain.tanpaWa ? h : { ...h, wa: { ...siram } };
	}
});
