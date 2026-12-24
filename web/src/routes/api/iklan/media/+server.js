import { IklanError } from '$lib/server/iklan/tabel.js';
import { MAKS_UNGGAH, daftarMedia, hapusMedia, isiFoto, jenisVideo, simpanFoto, simpanVideo } from '$lib/server/iklan/media.js';
import { balasJson, unitMilikSaya } from '$lib/server/iklan/unit.js';
import { checkRateLimit } from '$lib/server/rateLimit';

/** Daftar berkas; dengan ?isi=ID mengirim isi fotonya supaya kanvas di Studio bisa memakainya tanpa izin lintas situs. */
export const GET = async ({ url, cookies }) => {
	const id = url.searchParams.get('isi');
	if (!id) return balasJson('media', async () => daftarMedia((await unitMilikSaya(cookies, url.searchParams.get('unit'))).id));
	try {
		const isi = await isiFoto((await unitMilikSaya(cookies, url.searchParams.get('unit'))).id, id);
		return new Response(new Uint8Array(isi), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=600', 'x-content-type-options': 'nosniff' } });
	} catch (e) { return new Response(e instanceof IklanError ? e.message : 'Gagal', { status: e instanceof IklanError ? e.status : 500 }); }
};
export const POST = ({ request, cookies }) => balasJson('unggah', async () => {
	if (Number(request.headers.get('content-length')) > MAKS_UNGGAH + 100000) throw new IklanError('Berkasnya terlalu besar. Paling besar 4 MB.', 413);
	const f = await request.formData().catch(() => null), unit = await unitMilikSaya(cookies, f?.get('unit')), berkas = f?.get('berkas');
	if (!f || !(berkas instanceof File) || !berkas.size) throw new IklanError('Pilih berkasnya dulu.');
	if (berkas.size > MAKS_UNGGAH) throw new IklanError('Berkasnya terlalu besar. Paling besar 4 MB.', 413);
	if (!(await checkRateLimit({ key: String(unit.userId), prefix: 'rl:iklan:unggah', limit: 60, windowSec: 3600 })).allowed) throw new IklanError('Terlalu banyak unggahan. Coba lagi nanti.', 429);
	const isi = Buffer.from(await berkas.arrayBuffer()), o = { judul: f.get('judul'), asal: /** @type {'unggah' | 'studio'} */ (f.get('asal') === 'unggah' ? 'unggah' : 'studio') };
	return jenisVideo(isi) ? simpanVideo(unit.id, isi, { ...o, lebar: f.get('lebar'), tinggi: f.get('tinggi'), detik: f.get('detik') }) : simpanFoto(unit.id, isi, o);
});
/** Penjaga CSRF di hooks hanya memeriksa kiriman formulir, jadi asal permintaan DELETE diperiksa di sini. */
export const DELETE = ({ url, cookies, request }) => balasJson('hapus media', async () => {
	if (request.headers.get('origin') !== url.origin) throw new IklanError('Permintaan dari situs lain ditolak.', 403);
	return hapusMedia((await unitMilikSaya(cookies, url.searchParams.get('unit'))).id, url.searchParams.get('id'));
});
