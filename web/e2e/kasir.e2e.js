import { test, expect } from '@playwright/test';
import { buatUnit, jual, kertas, masuk, pasangPrinter, tanyaDb } from './bantu.js';

const pesanan = (/** @type {number} */ unit) => tanyaDb('SELECT order_number, total FROM pos_orders WHERE unit_id = ?', [unit]);

test('jual tunai: tercatat sekali dan stok berkurang', async ({ page }) => {
	const { slug, unit } = await buatUnit(await masuk(page));
	await page.goto(`/finance/${slug}/pos`);
	await jual(page, 'Budi');
	expect((await pesanan(unit)).map((p) => Number(p.total))).toEqual([12000]);
	expect((await tanyaDb('SELECT stok FROM products WHERE unit_id = ?', [unit]))[0].stok).toBe(19);
});

test('internet mati: tetap bisa jual, lalu terkirim sendiri tanpa dobel', async ({ page, context }) => {
	const { slug, unit } = await buatUnit(await masuk(page));
	await page.goto(`/finance/${slug}/pos`);
	await page.waitForTimeout(1500);
	await context.setOffline(true);
	await jual(page, 'Sari');
	await expect(page.getByTestId('struk-offline')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('status-luring')).toContainText('1 belum terkirim');
	expect(await pesanan(unit)).toHaveLength(0);
	await context.setOffline(false);
	await expect.poll(async () => (await pesanan(unit)).length, { timeout: 15_000 }).toBe(1);
	await expect(page.getByTestId('status-luring')).toBeHidden();
	await page.reload();
	await page.waitForTimeout(1500);
	expect(await pesanan(unit)).toHaveLength(1);
});

test('printer thermal: struk langsung keluar, dan kegagalan mencetak diberitahukan', async ({ page }) => {
	await pasangPrinter(page);
	const { slug } = await buatUnit(await masuk(page));
	await page.goto(`/finance/${slug}/pos`);
	await page.getByTestId('tombol-printer').click();
	const panel = page.getByTestId('printer-browser');
	await panel.getByRole('button', { name: 'Pilih printer' }).click();
	await expect(panel.getByRole('status')).toHaveText('RPP02N tersambung.');
	await panel.getByRole('button', { name: 'Tes cetak' }).click();
	await expect.poll(() => kertas(page)).toContain('printer siap dipakai');
	await page.keyboard.press('Escape');

	await page.evaluate(() => { /** @type {any} */ (window).__kertas = []; });
	await jual(page, 'Tono');
	await expect.poll(() => kertas(page)).toContain('Terima kasih');
	const struk = await kertas(page);
	for (const isi of ['Kedai Tes', 'Kopi 1', '1 x 12.000', 'TONO', 'Rp12.000']) expect(struk).toContain(isi);
	expect(await page.evaluate(() => /** @type {any} */ (window).__jendelaCetak)).toBe(0);

	await page.evaluate(() => { /** @type {any} */ (window).__kertasHabis = true; });
	await page.getByRole('button', { name: 'Cetak', exact: true }).click();
	await expect(page.getByText(/Sambungan ke printer terputus/)).toBeVisible();
});
