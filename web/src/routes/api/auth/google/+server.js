import { env } from '$env/dynamic/private';
import { db } from '$lib/server/drizzle';
import { users } from '$lib/server/schema';
import { eq } from 'drizzle-orm';
import { apiSuccess, apiError, apiRateLimit, apiValidationError } from '$lib/server/apiResponse';
import { checkRateLimit, getClientIP, API_LOGIN_LIMIT } from '$lib/server/rateLimit';
import { googleTokenSchema } from '$lib/server/validation';
import { createSession } from '$lib/server/session';
import { log } from '$lib/server/logger';
import { dev } from '$app/environment';
import { nowSqlWIB } from '$lib/server/dateUtils';
import { tautkanGoogle } from '$lib/server/verifikasiEmail';

/**
 * POST /api/auth/google
 * Flutter/Android kirim Google ID Token, backend verify & return session token.
 */
export async function POST({ request }) {
	// Rate limit per IP
	const ip = getClientIP(request);
	const rl = await checkRateLimit({
		key: ip,
		prefix: 'rl:api:google:ip',
		...API_LOGIN_LIMIT
	});
	if (!rl.allowed) {
		return apiRateLimit(rl.retryAfter);
	}

	// Parse & validasi body
	let body;
	try {
		body = await request.json();
	} catch {
		return apiError('Request body harus berformat JSON', 400, 'INVALID_JSON');
	}

	const parsed = googleTokenSchema.safeParse(body);
	if (!parsed.success) {
		return apiValidationError(parsed.error);
	}

	const { googleToken } = parsed.data;

	if (googleToken.length < 10) {
		return apiError('Google token terlalu pendek', 400, 'TOKEN_TOO_SHORT');
	}

	try {
        let profile;
        // Token tiruan HANYA untuk pengembangan lokal. Dulu berlaku juga di produksi, sehingga
        // siapa pun bisa login sebagai akun mana pun cukup dengan mengirim "mock-token-<email>".
        if (dev && googleToken.startsWith('mock-token-')) {
            const email = googleToken.replace('mock-token-', '');
            profile = {
                email: email,
                email_verified: 'true',
                sub: 'mock-google-id-' + email.split('@')[0],
                name: email.split('@')[0].toUpperCase(),
                picture: '',
                aud: env.GOOGLE_CLIENT_ID
            };
        } else {
            // Verifikasi Google ID Token via Google API
            const verifyRes = await fetch(
                `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(googleToken)}`
            );

            if (!verifyRes.ok) {
                return apiError('Google token tidak valid atau sudah kadaluarsa', 401, 'INVALID_GOOGLE_TOKEN');
            }

            profile = await verifyRes.json();

            // Trim possible surrounding quotes from env var
            const expectedAud = env.GOOGLE_CLIENT_ID.replace(/^"|"$/g, '');
            if (profile.aud !== expectedAud) {
                return apiError('Token bukan untuk aplikasi ini', 401, 'WRONG_AUDIENCE');
            }
            // Email yang belum diverifikasi Google tidak boleh dipakai mengambil alih akun ber-email sama
            if (String(profile.email_verified) !== 'true') {
                return apiError('Email Google belum terverifikasi', 401, 'EMAIL_NOT_VERIFIED');
            }
        }

		const email = profile.email;
		const googleId = profile.sub;
		const username = profile.name;
		const avatarUrl = profile.picture;

		if (!email) {
			return apiError('Profil Google tidak memiliki email', 401, 'NO_EMAIL');
		}

		const rows = await db
			.select({ id: users.id, username: users.username, email: users.email, role: users.role, googleId: users.googleId, avatarUrl: users.avatarUrl, emailVerifiedAt: users.emailVerifiedAt })
			.from(users)
			.where(eq(users.email, email))
			.limit(1);

		let userId;
		/** @type {{ id: number, username: string, email: string, role: string }} */
		let userData;

		if (rows.length === 0) {
			// User baru — daftarkan
			const [result] = await db.insert(users).values({
				username,
				email,
				googleId,
				avatarUrl,
				role: 'free',
				emailVerifiedAt: nowSqlWIB()
			});
			userId = result.insertId;
			userData = { id: userId, username, email, role: 'free' };
		} else {
			userId = rows[0].id;
			userData = {
				id: rows[0].id,
				username: rows[0].username,
				email: rows[0].email,
				role: rows[0].role
			};

			await tautkanGoogle(rows[0], googleId);
			if (!rows[0].avatarUrl && avatarUrl) await db.update(users).set({ avatarUrl }).where(eq(users.id, userId));
		}

		const sessionToken = await createSession(userId);

		return apiSuccess(
			{
				token: sessionToken,
				user: userData
			},
			'Login Google berhasil'
		);
	} catch (err) {
		log.auth.error({ err }, '[API Google Auth] Error');
		return apiError('Terjadi kesalahan server', 500, 'SERVER_ERROR');
	}
}
