/** Bukti kepemilikan email: tautan verifikasi dan penautan akun Google. */
import { env } from '$env/dynamic/private';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/drizzle';
import { users } from '$lib/server/schema';
import { createVerifyToken } from '$lib/server/emailToken';
import { sendVerifyEmail } from '$lib/server/email';
import { hapusSemuaSesiUser } from '$lib/server/session';
import { nowSqlWIB } from '$lib/server/dateUtils';
import { log } from '$lib/server/logger';

/**
 * Kirim tautan verifikasi. Kegagalan email tidak boleh menggagalkan pemanggil.
 * @param {{ id: number, username: string, email: string }} u
 * @returns {Promise<boolean>}
 */
export async function kirimVerifikasi(u) {
	try {
		const token = await createVerifyToken(u.id, u.email);
		const asal = (env.ORIGIN || 'http://localhost:5173').replace(/\/$/, '');
		const r = /** @type {any} */ (await sendVerifyEmail({ to: u.email, username: u.username, verifyUrl: `${asal}/auth/verify-email?token=${token}` }));
		return r?.success !== false && !r?.error;
	} catch (e) {
		log.auth.warn({ err: e instanceof Error ? e.message : e }, '[Verifikasi] email gagal dikirim');
		return false;
	}
}

/**
 * Perubahan pada akun lama saat pemilik email masuk lewat Google.
 * Akun yang emailnya belum terbukti bisa saja dibuat orang lain memakai email ini,
 * jadi kata sandi dan sesi lamanya tidak boleh ikut berlaku.
 * @param {{ googleId?: string | null, emailVerifiedAt?: string | null }} akun
 * @param {string} googleId
 */
export function penautanGoogle(akun, googleId) {
	const terbukti = Boolean(akun.emailVerifiedAt) || akun.googleId === googleId;
	return {
		cabut: !terbukti,
		set: {
			...(!akun.googleId || !terbukti ? { googleId } : {}),
			...(akun.emailVerifiedAt ? {} : { emailVerifiedAt: nowSqlWIB() }),
			...(terbukti ? {} : { password: null })
		}
	};
}

/**
 * @param {{ id: number, googleId?: string | null, emailVerifiedAt?: string | null }} akun
 * @param {string} googleId
 */
export async function tautkanGoogle(akun, googleId) {
	const { cabut, set } = penautanGoogle(akun, googleId);
	if (Object.keys(set).length) await db.update(users).set(set).where(eq(users.id, akun.id));
	if (cabut) await hapusSemuaSesiUser(akun.id);
}
