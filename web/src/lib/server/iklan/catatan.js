/** Catatan setiap perubahan iklan. Hanya ditambah; tidak ada jalan untuk mengubah atau menghapusnya dari aplikasi. */
import { nowSqlWIB } from '$lib/server/dateUtils';
import { kueri } from './tabel.js';

/** @param {{ unitId: number, userId?: number | null, kampanyeId?: number | null, nama?: string, platform?: string, oleh: 'pemilik' | 'autopilot', aksi: string, sebelum?: any, sesudah?: any, hasil: string, pesan?: string }} c */
export const catat = async (c) => (await kueri('INSERT INTO ads_catatan (unit_id, user_id, kampanye_id, nama, platform, oleh, aksi, sebelum, sesudah, hasil, pesan, waktu) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [c.unitId, c.userId ?? null, c.kampanyeId ?? null, String(c.nama ?? '').slice(0, 200), c.platform ?? '', c.oleh, c.aksi, String(c.sebelum ?? '').slice(0, 60), String(c.sesudah ?? '').slice(0, 60), c.hasil, String(c.pesan ?? '').slice(0, 300), nowSqlWIB()])).insertId;
/** @param {number} id @param {string} hasil @param {string} [pesan] */
export const hasilCatatan = (id, hasil, pesan = '') => kueri('UPDATE ads_catatan SET hasil = ?, pesan = ? WHERE id = ?', [hasil, pesan.slice(0, 300), id]);
/** @param {number} unitId @param {number} [batas] */
export const daftarCatatan = (unitId, batas = 200) => kueri('SELECT id, nama, platform, oleh, aksi, sebelum, sesudah, hasil, pesan, waktu FROM ads_catatan WHERE unit_id = ? ORDER BY id DESC LIMIT ?', [unitId, batas]);
