/**
 * Satu antarmuka untuk semua platform iklan.
 * @typedef {{ id: string, nama: string, mata: string, zona: string, induk: string, aktif: boolean }} Akun
 * @typedef {{ token: string, akun: string, induk: string }} Kunci
 * @typedef {{ luarId: string, nama: string, status: 'AKTIF' | 'JEDA', statusAsli: string, tujuan: string, anggaran: number | null, anggaranDi: 'kampanye' | 'grup' | 'total' | 'banyak', anggaranRef: string }} Kampanye
 * @typedef {{ luarId: string, tanggal: string, biaya: number, tayang: number, klik: number, konversi: number, nilai: number }} Harian
 * @typedef {{
 *   siap: () => boolean,
 *   alamatIzin: (p: { state: string, balik: string }) => string,
 *   tukarKode: (p: { kode: string, balik: string }) => Promise<{ token: string, segar: string | null, habis: number | null }>,
 *   segarkan?: (segar: string) => Promise<{ token: string, habis: number }>,
 *   daftarAkun: (token: string) => Promise<Akun[]>,
 *   kampanye: (k: Kunci) => Promise<Kampanye[]>,
 *   harian: (k: Kunci, dari: string, sampai: string) => Promise<Harian[]>,
 *   ubahStatus: (k: Kunci, c: { luarId: string }, aktif: boolean) => Promise<void>,
 *   ubahAnggaran: (k: Kunci, c: { luarId: string, anggaranRef: string }, nilai: number) => Promise<void>
 * }} Adapter
 */
import { IklanError } from './tabel.js';
import { meta } from './meta.js';
import { tiktok } from './tiktok.js';
import { google } from './google.js';

export const ADAPTER = /** @type {Record<string, Adapter>} */ ({ meta, tiktok, google });
/** @param {unknown} p @returns {Adapter} */
export function adapter(p) {
	const a = Object.hasOwn(ADAPTER, String(p)) ? ADAPTER[String(p)] : null;
	if (!a) throw new IklanError('Platform iklan tidak dikenali.');
	return a;
}
