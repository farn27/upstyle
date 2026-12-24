import crypto from 'crypto';
import { verifyState } from '$lib/server/crypto.js';
import { log } from '$lib/server/logger';
import { adapter } from '$lib/server/iklan/platform.js';
import { alamatBalik, simpanIzin, JALUR_KEMBALI } from '$lib/server/iklan/koneksi.js';
import { IklanError, kueri } from '$lib/server/iklan/tabel.js';

const amankan = (/** @type {string} */ s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Halaman perantara: cookie sesi SameSite=Strict baru ikut bila navigasinya berasal dari situs sendiri. @param {string} judul @param {string} pesan @param {string | null} tujuan @param {number} status */
const halaman = (judul, pesan, tujuan, status) => new Response(`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="referrer" content="no-referrer">${tujuan && status === 200 ? `<meta http-equiv="refresh" content="0;url=${tujuan}">` : ''}<title>${judul}</title></head><body style="font:16px/1.6 system-ui,sans-serif;max-width:34rem;margin:12vh auto;padding:0 1.25rem;color:#1b1f1d"><h1 style="font-size:1.35rem">${judul}</h1><p>${amankan(pesan)}</p>${tujuan ? `<p><a href="${tujuan}" style="color:#1d4d40;font-weight:600">Kembali ke Pusat Iklan</a></p>` : ''}</body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });

/** Kembali dari halaman izin platform. */
export async function GET({ url, params, cookies }) {
	const s = verifyState(url.searchParams.get('state') || ''), sidik = cookies.get('iklan_izin') || '';
	cookies.delete('iklan_izin', { path: JALUR_KEMBALI }); // sekali pakai
	const sama = typeof s?.n === 'string' && s.n.length === sidik.length && sidik.length > 20 && crypto.timingSafeEqual(Buffer.from(s.n), Buffer.from(sidik));
	if (!s || s.j !== 'iklan' || s.p !== params.platform || !sama) return halaman('Izin tidak bisa dipakai', 'Mulai lagi dari tombol Hubungkan di Pusat Iklan, di peramban yang sama.', null, 403);
	const tujuan = `/ecommerce/${encodeURIComponent(String(s.slug))}/iklan?tab=koneksi`;
	if (typeof s.x !== 'number' || Date.now() > s.x) return halaman('Waktunya habis', 'Izinnya harus selesai dalam 15 menit. Silakan ulangi.', tujuan, 410);
	const kode = url.searchParams.get('code') || url.searchParams.get('auth_code');
	if (!kode || kode.length > 2000) return halaman('Akun belum terhubung', 'Izinnya dibatalkan atau tidak lengkap. Tidak ada yang berubah.', tujuan, 400);
	try {
		if (!(await kueri('SELECT id FROM unit_bisnis WHERE id = ? AND user_id = ?', [s.unitId, s.u])).length) return halaman('Unit tidak ditemukan', 'Unit bisnis ini bukan milikmu atau sudah dihapus.', null, 404);
		await simpanIzin(s.unitId, String(params.platform), await adapter(params.platform).tukarKode({ kode, balik: alamatBalik(String(params.platform), url.origin) }));
		return halaman('Berhasil', 'Izin diterima. Membuka daftar akun iklanmu.', `${tujuan}&pilih=${params.platform}`, 200);
	} catch (e) {
		if (!(e instanceof IklanError)) log.api.error({ err: e }, '[Iklan] Kembali dari izin');
		return halaman('Akun belum terhubung', e instanceof IklanError ? e.message : 'Terjadi kesalahan di server. Coba lagi sebentar.', tujuan, 502);
	}
}
