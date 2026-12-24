/** Panggilan ke API platform iklan: batas waktu, tanpa pengalihan, dan galat yang seragam. Token tidak pernah masuk alamat, log, atau pesan. */
import { IklanError } from './tabel.js';

/**
 * token = izin habis atau dicabut; izin = akun tidak berhak; batas = terlalu sering; tolak = permintaan ditolak platform;
 * sibuk = platform bermasalah; ragu = jawaban tidak diterima, jadi belum tentu gagal.
 * @typedef {'token' | 'izin' | 'batas' | 'tolak' | 'sibuk' | 'ragu'} JenisGalat
 */
export class PlatformError extends IklanError {
	/** @param {JenisGalat} jenis @param {string} pesan */
	constructor(jenis, pesan) { super(pesan, { token: 409, izin: 403, batas: 429, tolak: 422, sibuk: 502, ragu: 504 }[jenis]); this.jenis = jenis; }
}
const PESAN = /** @type {Record<JenisGalat, string>} */ ({
	token: 'Izin ke akun iklan sudah habis atau dicabut. Hubungkan ulang di tab Koneksi.', izin: 'Akun iklan ini belum memberi izin untuk tindakan itu.', batas: 'Platform iklan sedang membatasi permintaan. Coba lagi beberapa menit lagi.',
	tolak: 'Platform iklan menolak permintaan ini.', sibuk: 'Platform iklan sedang bermasalah. Coba lagi sebentar.', ragu: 'Platform iklan tidak menjawab tepat waktu.'
});
/** @param {JenisGalat} jenis @param {unknown} [rinci] pesan dari platform; dibersihkan sebelum ditampilkan */
export function galat(jenis, rinci) {
	const r = String(rinci ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\b[A-Za-z0-9_\-|.]{40,}\b/g, '…').replace(/\s+/g, ' ').trim().slice(0, 220);
	return new PlatformError(jenis, jenis === 'tolak' && r ? `${PESAN.tolak} Alasannya: ${r}` : PESAN[jenis]);
}

/**
 * @param {string} alamat @param {{ metode?: string, kepala?: Record<string, string>, json?: any, form?: Record<string, string>, batas?: number, galat: (isi: any, status: number) => { jenis: JenisGalat, pesan?: unknown } | null }} o
 * @returns {Promise<any>}
 */
export async function panggil(alamat, o) {
	const metode = o.metode || (o.json || o.form ? 'POST' : 'GET');
	let r, teks;
	try {
		r = await fetch(alamat, {
			method: metode, redirect: 'error', signal: AbortSignal.timeout(o.batas || 20000),
			headers: { accept: 'application/json', ...(o.json ? { 'content-type': 'application/json' } : {}), ...o.kepala },
			body: o.json ? JSON.stringify(o.json) : o.form ? new URLSearchParams(o.form) : undefined
		});
		teks = await r.text();
	} catch { throw galat(metode === 'GET' ? 'sibuk' : 'ragu'); }
	/** @type {any} */ let isi = null;
	try { isi = teks ? JSON.parse(teks) : {}; } catch { /* halaman galat, bukan JSON */ }
	const g = isi && typeof isi === 'object' ? o.galat(isi, r.status) : null;
	if (g) throw galat(g.jenis, g.pesan);
	if (!r.ok || !isi || typeof isi !== 'object') throw galat(r.status === 401 ? 'token' : r.status === 429 ? 'batas' : r.status >= 500 ? (metode === 'GET' ? 'sibuk' : 'ragu') : r.ok ? 'sibuk' : 'tolak');
	return isi;
}
