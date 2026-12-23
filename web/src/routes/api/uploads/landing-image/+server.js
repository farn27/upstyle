import { json } from '@sveltejs/kit';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import crypto from 'crypto';
import { getCurrentUserId } from '$lib/server/getUser';
import { validateImage, processProductImage } from '$lib/server/imageProcessor.js';
import { uploadToSupabase, isSupabaseConfigured } from '$lib/server/storage.js';
import { log } from '$lib/server/logger';

/** POST /api/uploads/landing-image — sisi terpanjang 1920px, WebP (foto produk biasa dibatasi 800px, terlalu kecil untuk latar halaman) */
export async function POST({ request, cookies }) {
	try {
		if (!(await getCurrentUserId(cookies, request))) return json({ success: false, message: 'Silakan login ulang' }, { status: 401 });
		const berkas = (await request.formData().catch(() => null))?.get('image');
		if (!(berkas instanceof File) || !berkas.size) return json({ success: false, message: 'Pilih gambar dulu' }, { status: 400 });
		const asli = Buffer.from(await berkas.arrayBuffer());
		const cek = await validateImage(asli, { maxSizeMB: 5 });
		if (!cek.valid) return json({ success: false, message: cek.error }, { status: 400 });
		const isi = await processProductImage(asli, { width: 1920, height: 1920, quality: 78 });
		const nama = `lp-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.webp`;
		if (isSupabaseConfigured()) return json({ success: true, data: { url: (await uploadToSupabase(isi, nama, 'image/webp', 'products')).url } });
		const folder = join(process.cwd(), 'static', 'uploads', 'products');
		mkdirSync(folder, { recursive: true });
		writeFileSync(join(folder, nama), isi);
		return json({ success: true, data: { url: `/uploads/products/${nama}` } });
	} catch (err) {
		log.api.error({ err }, '[Upload] Gambar landing page');
		return json({ success: false, message: 'Gambar gagal diunggah' }, { status: 500 });
	}
}
