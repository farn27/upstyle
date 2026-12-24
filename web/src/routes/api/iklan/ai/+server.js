import { buatFotoAI, buatTeks, cekVideoAI, mulaiVideoAI } from '$lib/server/iklan/ai.js';
import { buatKonsep } from '$lib/server/iklan/konsep.js';
import { MAKS_UNGGAH, isiFoto } from '$lib/server/iklan/media.js';
import { IklanError } from '$lib/server/iklan/tabel.js';
import { balasJson, unitMilikSaya } from '$lib/server/iklan/unit.js';
import { checkRateLimit } from '$lib/server/rateLimit';

export const config = { maxDuration: 60 };
export const GET = ({ url, cookies }) => balasJson('cek video', async () => cekVideoAI((await unitMilikSaya(cookies, url.searchParams.get('unit'))).id, url.searchParams.get('id')));
export const POST = ({ request, cookies }) => balasJson('ai', async () => {
	const f = await request.formData().catch(() => null);
	if (!f) throw new IklanError('Permintaan tidak bisa dibaca.');
	const unit = await unitMilikSaya(cookies, f.get('unit')), apa = f.get('apa'), dasar = { userId: unit.userId, unitId: unit.id };
	if (!(await checkRateLimit({ key: String(unit.userId), prefix: 'rl:iklan:ai', limit: 30, windowSec: 3600 })).allowed) throw new IklanError('Terlalu banyak permintaan AI. Coba lagi nanti.', 429);
	if (apa === 'teks') return buatTeks({ ...dasar, tempat: f.get('tempat'), produkId: f.get('produk'), cerita: f.get('cerita'), promo: f.get('promo'), gaya: f.get('gaya') });
	const b = f.get('foto');
	if (b instanceof File && b.size > MAKS_UNGGAH) throw new IklanError('Fotonya terlalu besar. Paling besar 4 MB.', 413);
	const foto = b instanceof File && b.size ? Buffer.from(await b.arrayBuffer()) : await isiFoto(unit.id, f.get('media'));
	if (apa === 'foto') return buatFotoAI({ ...dasar, foto, latar: f.get('latar'), rasio: f.get('rasio'), catatan: f.get('catatan'), ruang: f.get('ruang') === '1' });
	if (apa === 'konsep') return buatKonsep({ ...dasar, foto, produkId: f.get('produk'), nama: f.get('nama'), harga: f.get('harga'), cerita: f.get('cerita'), promo: f.get('promo'), gaya: f.get('gaya') });
	if (apa === 'video') return mulaiVideoAI({ ...dasar, foto, rasio: f.get('rasio'), catatan: f.get('catatan') });
	throw new IklanError('Permintaan tidak dikenali.');
});
