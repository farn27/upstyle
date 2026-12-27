/**
 * Penulis file Excel dari Rust (WebAssembly), sumber di rust/excel. Sekitar 3× lebih cepat dari ExcelJS.
 * bizgrow_excel.js dan .wasm di folder ini hasil `rust/excel/bangun.sh`, jangan diedit langsung.
 */
import { buat_excel, initSync } from './bizgrow_excel.js';
// Disisipkan sebagai data supaya ikut terbawa ke fungsi Vercel tanpa membaca file saat berjalan
import wasm from './bizgrow_excel_bg.wasm?url&inline';

let siap = false;

/**
 * @typedef {{ tebal?: boolean, tengah?: boolean, ukuran?: number, warna?: string, latar?: string, format?: string, garisBawah?: ['thin' | 'hair', string] }} Gaya
 * @typedef {string | number | null | undefined} Nilai
 * @typedef {Nilai | [number, Nilai]} Sel nilai polos atau [nomor gaya, nilai]
 * @param {{ nama: string, pembuat?: string, lebar?: number[], gaya?: Gaya[], gabung?: [number, number, number][], baris: Sel[][] }} lembar
 *   gabung: [baris, kolom awal, kolom akhir], dihitung dari 0
 * @returns {Buffer}
 */
export function buatExcel(lembar) {
	if (!siap) {
		initSync({ module: Buffer.from(wasm.slice(wasm.indexOf(',') + 1), 'base64') });
		siap = true;
	}
	return Buffer.from(buat_excel(JSON.stringify(lembar)));
}
