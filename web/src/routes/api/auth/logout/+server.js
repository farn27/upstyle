import { json } from '@sveltejs/kit';
import { deleteSession } from '$lib/server/session';

/**
 * Keluar dari aplikasi: token sesi dicabut di server, jadi token yang tersisa di HP tidak bisa dipakai lagi.
 * (Dulu hanya menghapus cookie bernama salah, token tetap berlaku sampai 30 hari.)
 * @type {import('./$types').RequestHandler}
 */
export async function POST({ cookies, request }) {
	const auth = request.headers.get('authorization') || '';
	const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : cookies.get('session_id');
	if (token) await deleteSession(token);
	cookies.delete('session_id', { path: '/' });
	return json({ success: true, message: 'Berhasil keluar' });
}
