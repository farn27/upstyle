/** POST /api/konsol/verifikasi-email — kirim tautan verifikasi ke email tim yang belum terbukti (3 kali per jam). */
import { json } from '@sveltejs/kit';
import { calonAnggota } from '$lib/server/konsol/akses';
import { checkRateLimit } from '$lib/server/rateLimit';
import { kirimVerifikasi } from '$lib/server/verifikasiEmail';

export async function POST({ request, locals }) {
	const u = await calonAnggota(locals);
	if (!u) return json({ message: 'Not Found' }, { status: 404 });
	if (request.headers.get('x-konsol') !== '1') return json({ message: 'Permintaan tidak sah' }, { status: 400 });
	if (u.terbukti) return json({ ok: true, sudah: true });
	const rl = await checkRateLimit({ key: String(u.id), prefix: 'rl:konsol:verifikasi', limit: 3, windowSec: 3600 });
	if (!rl.allowed) return json({ message: 'Tautan sudah dikirim beberapa kali. Coba lagi satu jam lagi.' }, { status: 429 });
	const ok = await kirimVerifikasi(u);
	return ok ? json({ ok: true }) : json({ message: 'Email gagal dikirim. Pakai login Google dengan email yang sama.' }, { status: 502 });
}
