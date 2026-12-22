/**
 * Membuat gambar cadangan 3D landing page (static/landing/3d/<adegan>.webp dan <adegan>-hp.webp).
 * Dipakai sebelum mesin 3D siap (pembuka) dan di perangkat tanpa WebGL. Jalankan ulang bila adegan berubah:
 *   node scripts/poster-landing.mjs http://localhost:3000/
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const url = process.argv[2] || 'http://localhost:3000/';
const tujuan = new URL('../static/landing/3d/', import.meta.url);
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
for (const [akhiran, width, height] of [['', 1920, 1000], ['-hp', 412, 860]]) {
	const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
	// tanpa worker supaya isi kanvas bisa dibaca
	await p.addInitScript(() => { delete window.OffscreenCanvas; });
	await p.goto(url, { waitUntil: 'load' });
	for (const el of await p.$$('.pg')) {
		await el.scrollIntoViewIfNeeded();
		await p.waitForFunction((e) => e.classList.contains('siap'), el, { timeout: 20000 });
		await p.waitForTimeout(500);
		const [nama, data] = await el.evaluate((e) => [e.dataset.adegan, e.querySelector('canvas').toDataURL('image/webp', 0.8)]);
		const isi = Buffer.from(data.split(',')[1], 'base64');
		writeFileSync(new URL(nama + akhiran + '.webp', tujuan), isi);
		console.log(nama + akhiran, (isi.length / 1024).toFixed(1) + ' KB');
	}
	await p.close();
}
await b.close();
