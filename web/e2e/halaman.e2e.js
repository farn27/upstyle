import { test, expect } from '@playwright/test';
import { buatUnit, masuk, tanyaDb } from './bantu.js';

test('halaman umum terbuka, halaman dalam meminta masuk', async ({ page }) => {
	/** @type {string[]} */
	const galat = [];
	page.on('pageerror', (e) => galat.push(e.message));
	for (const alamat of ['/', '/auth/login', '/auth/register']) expect((await page.goto(alamat))?.status(), alamat).toBe(200);
	await page.goto('/finance');
	await expect(page).toHaveURL(/\/auth\/login/);
	expect(galat).toEqual([]);
});

test('halaman utama unit terbuka tanpa galat', async ({ page }) => {
	const { slug } = await buatUnit(await masuk(page));
	/** @type {string[]} */
	const galat = [];
	page.on('pageerror', (e) => galat.push(e.message));
	for (const sub of ['', '/entry', '/history', '/produk', '/produk/label', '/pos', '/pos/reports', '/pengadaan', '/crm', '/hr', '/piutang', '/hutang', '/jurnal-umum', '/buku-besar', '/laporan', '/settings'])
		expect((await page.goto(`/finance/${slug}${sub}`))?.status(), sub).toBe(200);
	for (const sub of ['', '/orders', '/katalog', '/landing-page', '/analisis', '/iklan', '/sales', '/marketing', '/layanan'])
		expect((await page.goto(`/ecommerce/${slug}${sub}`))?.status(), sub).toBe(200);
	expect(galat).toEqual([]);
});

test('unit milik akun lain tidak bisa dibuka', async ({ page, browser }) => {
	const { slug } = await buatUnit(await masuk(page));
	const lain = await (await browser.newContext()).newPage();
	await masuk(lain);
	for (const sub of ['/produk/label', '/pos', '/laporan']) {
		const r = await lain.goto(`/finance/${slug}${sub}`);
		expect((await lain.content()).includes('Kopi 1'), `${sub} ${r?.status()}`).toBe(false);
	}
});

test('label barcode: kode dibuatkan, kode lama tidak diganti, dan lembar cetaknya benar', async ({ page }) => {
	const nama = await masuk(page);
	const sku = `SKU-${nama.slice(-6).toUpperCase()}`;
	const { slug, unit } = await buatUnit(nama, [{ stok: 3 }, { sku }, { barcode: '8991234567890' }]);
	await page.addInitScript(() => { window.print = () => { /** @type {any} */ (window).__lembar = document.getElementById('lembar-label')?.outerHTML; }; });
	await page.goto(`/finance/${slug}/produk/label`);
	await page.getByRole('button', { name: 'Pilih semua' }).click();
	await page.getByRole('button', { name: 'Buatkan barcode' }).click();
	await expect(page.getByText('1 produk sudah punya barcode.')).toBeVisible();
	const kode = await tanyaDb('SELECT nama, barcode, sku FROM products WHERE unit_id = ? ORDER BY nama', [unit]);
	expect(kode[0].barcode).toMatch(/^2\d{12}$/);
	expect([kode[1].barcode, kode[2].barcode]).toEqual([null, '8991234567890']);

	await page.getByRole('spinbutton', { name: 'Jumlah label Kopi 1' }).fill('3');
	await page.getByRole('spinbutton', { name: 'Jumlah label Kopi 1' }).press('Tab');
	await page.getByRole('button', { name: 'Cetak 5 label' }).click();
	const lembar = await page.evaluate(() => /** @type {any} */ (window).__lembar);
	expect(lembar.match(/<section/g)).toHaveLength(5);
	expect(lembar.match(/<svg/g)).toHaveLength(5);
	for (const isi of ['Kopi 1', sku, '8991234567890', 'Rp12.000']) expect(lembar).toContain(isi);
});

test('tur: muncul sendiri sekali untuk akun baru, tidak untuk unit yang sudah berisi', async ({ page }) => {
	const nama = await masuk(page);
	const tur = page.locator('.driver-popover');
	await expect(tur).toContainText('Selamat datang di Bizgrow');
	for (let i = 0; i < 4; i++) await tur.getByRole('button', { name: 'Lanjut' }).click();
	await tur.getByRole('button', { name: 'Selesai' }).click();
	await expect(tur).toBeHidden();
	await page.reload();
	await page.waitForTimeout(1500);
	await expect(tur).toBeHidden();

	const { slug } = await buatUnit(nama);
	await page.goto(`/finance/${slug}`);
	await page.waitForTimeout(1500);
	await expect(tur).toBeHidden();
	await page.goto(`/finance/${slug}?tur=1`);
	await expect(tur).toContainText('1. Isi produk');
	await expect(page).toHaveURL(new RegExp(`/finance/${slug}$`));
	await page.keyboard.press('Escape');
	await expect(tur).toBeHidden();
	await page.goto(`/finance/${slug}/pos`);
	await page.waitForTimeout(1500);
	await expect(tur).toBeHidden();
});
