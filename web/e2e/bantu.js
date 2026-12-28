/** Akun, unit, dan produk contoh untuk tes browser. */
import mysql from 'mysql2/promise';

const SANDI = 'Rahasia#123';

export const buka = () => mysql.createConnection(String(process.env.DATABASE_URL));

/** Daftar lewat API, lalu masuk lewat halaman login seperti pengguna. @param {import('@playwright/test').Page} page */
export async function masuk(page) {
	const nama = `tes${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
	// Pendaftaran dan login dibatasi per alamat IP; tiap akun tes memakai alamatnya sendiri
	await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250) + 1).join('.')}` });
	const r = await page.request.post('/api/auth/register', { data: { username: nama, email: `${nama}@contoh.id`, password: SANDI } });
	if (!r.ok()) throw new Error(`pendaftaran gagal: ${r.status()} ${await r.text()}`);
	await page.goto('/auth/login');
	await page.fill('input[name="username"]', nama);
	await page.fill('input[name="password"]', SANDI);
	await page.locator('input[name="password"]').press('Enter');
	await page.waitForURL('/');
	return nama;
}

/** @param {string} nama @param {{ barcode?: string | null, sku?: string | null, stok?: number }[]} [produk] */
export async function buatUnit(nama, produk = [{}]) {
	const db = await buka();
	const [[u]] = /** @type {any} */ (await db.query('SELECT id FROM users WHERE username = ?', [nama]));
	const slug = `kedai-${nama}`;
	const [unit] = /** @type {any} */ (await db.query('INSERT INTO unit_bisnis SET ?', [{ user_id: u.id, nama_unit: 'Kedai Tes', slug, kategori: 'RETAIL' }]));
	for (const [i, p] of produk.entries()) {
		await db.query('INSERT INTO products SET ?', [{ id: `${slug}-${i}`, slug: `${slug}-p${i}`, nama: `Kopi ${i + 1}`, user_id: u.id, unit_id: unit.insertId, harga_beli: 5000, harga_jual: 12000, stok: p.stok ?? 20, barcode: p.barcode ?? null, sku: p.sku ?? null }]);
	}
	await db.end();
	return { slug, unit: unit.insertId };
}

/** @param {string} sql @param {any[]} isi @returns {Promise<any[]>} */
export async function tanyaDb(sql, isi) {
	const db = await buka();
	const [baris] = await db.query(sql, isi);
	await db.end();
	return /** @type {any[]} */ (baris);
}

/** Printer Bluetooth tiruan: semua byte yang dikirim terkumpul di `window.__kertas`. @param {import('@playwright/test').Page} page */
export const pasangPrinter = (page) =>
	page.addInitScript(() => {
		const w = /** @type {any} */ (window);
		w.__kertas = [];
		w.__jendelaCetak = 0;
		window.print = () => { w.__jendelaCetak++; };
		const layanan = '000018f0-0000-1000-8000-00805f9b34fb';
		const jalur = {
			properties: { write: true }, service: { uuid: layanan },
			writeValueWithResponse: async (/** @type {Uint8Array} */ b) => { if (w.__kertasHabis) throw new Error('GATT operation failed'); w.__kertas.push(...b); }
		};
		const gatt = { connected: false, connect: async () => { gatt.connected = true; return { getPrimaryServices: async () => [{ uuid: layanan, getCharacteristics: async () => [jalur] }] }; }, disconnect: () => { gatt.connected = false; } };
		Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: async () => ({ id: 'p1', name: 'RPP02N', gatt }) } });
	});

/** Tulisan yang sudah sampai ke printer tiruan. @param {import('@playwright/test').Page} page @returns {Promise<string>} */
export const kertas = (page) => page.evaluate(() => String.fromCharCode(.../** @type {any} */ (window).__kertas));

/** Masukkan "Kopi 1" ke keranjang lalu bayar tunai. @param {import('@playwright/test').Page} page @param {string} pelanggan */
export async function jual(page, pelanggan) {
	await page.getByText('Kopi 1', { exact: true }).first().click();
	await page.getByRole('button', { name: /^\s*Bayar\s*$/ }).first().click();
	await page.locator('input[placeholder*="ama"]:visible').last().fill(pelanggan);
	await page.locator('button:visible').filter({ hasText: /konfirmasi/i }).last().click();
	await page.getByText('Pembayaran Sukses').waitFor();
}
