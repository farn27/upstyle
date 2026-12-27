import { redirect } from '@sveltejs/kit';
import crypto from 'crypto';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/drizzle';
import { users } from '$lib/server/schema';
import { eq } from 'drizzle-orm';
import { secureCookieOptions } from '$lib/server/cookieOptions';
import { createSession } from '$lib/server/session';
import { log } from '$lib/server/logger';
import { nowSqlWIB } from '$lib/server/dateUtils';
import { tautkanGoogle } from '$lib/server/verifikasiEmail';

/** @param {string} a @param {string} b */
function timingSafeSama(a, b) {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function GET({ url, cookies }) {
    try {
        const code = url.searchParams.get('code');
        const state = url.searchParams.get('state');
        const stateCookie = cookies.get('oauth_state');
        cookies.delete('oauth_state', { path: '/auth/callback' });

        if (!code) throw redirect(303, '/auth/login?error=auth_failed');
        // Tolak callback yang tidak dimulai dari peramban ini (login CSRF)
        if (!state || !stateCookie || !timingSafeSama(state, stateCookie)) {
            log.auth.warn({}, '[Google OAuth] state tidak cocok');
            throw redirect(303, '/auth/login?error=auth_failed');
        }

        const origin = (url.origin && !url.origin.includes('localhost') ? url.origin : (env.ORIGIN || url.origin)).replace(/\/$/, '');
        const redirectUri = `${origin}/auth/callback/google`;

        // 1. Tukar 'code' dengan Access Token
        const res = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                code,
                client_id: env.GOOGLE_CLIENT_ID,
                client_secret: env.GOOGLE_CLIENT_SECRET,
                redirect_uri: redirectUri,
                grant_type: 'authorization_code'
            })
        });
        const tokens = await res.json();

        if (tokens.error) {
            log.auth.error({ error: tokens.error, desc: tokens.error_description }, 'Google OAuth Token Error');
            throw redirect(303, '/auth/login?error=oauth_token_failed');
        }

        // 2. Ambil Profil User dari Google
        const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokens.access_token}` }
        });
        const profile = await userRes.json();

        // Email harus sudah diverifikasi Google sebelum dipakai untuk menautkan akun yang ada
        if (profile.error || !profile.email || profile.verified_email === false) {
            log.auth.error({ profile }, 'Google OAuth Profile Error');
            throw redirect(303, '/auth/login?error=oauth_profile_failed');
        }

        // 3. Cek atau Daftarkan User di Database
        const existingUsers = await db.select({ id: users.id, googleId: users.googleId, avatarUrl: users.avatarUrl, emailVerifiedAt: users.emailVerifiedAt }).from(users).where(eq(users.email, profile.email)).limit(1);
        
        let userId;
        if (existingUsers.length === 0) {
            const [result] = await db.insert(users).values({
                username: profile.name || profile.email.split('@')[0],
                email: profile.email,
                password: null,
                googleId: profile.id,
                avatarUrl: profile.picture || null,
                role: 'free',
                companyId: null,
                emailVerifiedAt: nowSqlWIB(),
                createdAt: nowSqlWIB()
            });
            userId = result.insertId;
        } else {
            userId = existingUsers[0].id;
            await tautkanGoogle(existingUsers[0], profile.id);
            if (!existingUsers[0].avatarUrl && profile.picture) {
                await db.update(users).set({ avatarUrl: profile.picture }).where(eq(users.id, userId));
            }
        }

        // 4. Set Cookie Sesi (Login Berhasil)
        const sessionToken = await createSession(userId);
        cookies.set('session_id', sessionToken, secureCookieOptions(60 * 60 * 24 * 7));

        throw redirect(303, '/finance');
    } catch (err) {
        // Rethrow SvelteKit redirects
        if (err && typeof err === 'object' && 'status' in err && 'location' in err) {
            throw err;
        }
        log.auth.error({ err }, '[Google OAuth Exception]');
        // Detail galat tidak lagi ditaruh di URL (bisa membocorkan info server)
        throw redirect(303, '/auth/login?error=oauth_server_error');
    }
}