/**
 * Analisis landing page. Yang dijaga: angka omzet selalu berasal dari pesanan asli, data unit lain tidak pernah terlihat atau
 * tersentuh, kiriman palsu dari internet tidak merusak data, dan pencatatan tidak pernah menggagalkan pembeli.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { TEMPAT_IKLAN, asalKunjungan, hostPerujuk, keCsv, namaSumber, rapiKode, rapiKunci, selCsv, tautanIklan } from '../lib/landing/asal.js';
import { bagi, hariKe, kelompokAsal, kesimpulan, namaAsal, perubahan, ringkasAngka, tanggal, ujungSumbu } from '../lib/landing/analisis/hitung.js';
import { SKRIP_PUBLIK } from '../lib/landing/skripPublik.js';
import { rapikan } from '../lib/landing/model.js';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
vi.mock('$env/dynamic/private', () => ({ env: process.env }));
vi.mock('$lib/server/redis', () => ({ redis: null }));
const saya = vi.hoisted(() => ({ id: /** @type {number | null} */ (null) }));
vi.mock('$lib/server/getUser', () => ({ getCurrentUserId: async () => saya.id }));

const UA = 'Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

describe('Asal kunjungan', () => {
	it('nama iklan yang ditulis berbeda-beda disamakan', () => {
		expect(asalKunjungan({ s: 'FB', m: 'CPC', k: 'Promo Lebaran!' })).toMatchObject({ sumber: 'facebook', media: 'iklan', kampanye: 'promo-lebaran' });
		expect(asalKunjungan({ s: 'Meta Ads', m: 'paid_social', k: 'x' })).toMatchObject({ sumber: 'facebook', media: 'iklan' });
		expect(asalKunjungan({ s: 'ig', m: 'bio' })).toMatchObject({ sumber: 'instagram', media: 'sosial' });
	});
	it('penanda klik iklan dan perujuk dikenali; pindah halaman sendiri bukan rujukan', () => {
		expect(asalKunjungan({ i: 'gg', r: 'www.google.com' })).toMatchObject({ sumber: 'google', media: 'iklan' });
		expect(asalKunjungan({ i: 'tt' })).toMatchObject({ sumber: 'tiktok', media: 'iklan' });
		expect(asalKunjungan({ i: 'fb', r: 'l.instagram.com' })).toMatchObject({ sumber: 'instagram', media: 'sosial' });
		expect(asalKunjungan({ r: 'www.google.co.id' })).toMatchObject({ sumber: 'google', media: 'pencarian' });
		expect(asalKunjungan({ r: 'com.instagram.android' })).toMatchObject({ sumber: 'instagram' });
		expect(asalKunjungan({ r: 'blog.contoh.id' })).toMatchObject({ sumber: 'blog.contoh.id', media: 'rujukan' });
		expect(asalKunjungan({ r: 'toko.id' }, 'toko.id')).toMatchObject({ sumber: 'langsung' });
		expect(asalKunjungan({})).toMatchObject({ sumber: 'langsung', media: 'langsung' });
	});
	it('nilai jahat dibersihkan dan dipotong', () => {
		const a = asalKunjungan({ s: '<script>alert(1)</script>', m: { a: 1 }, k: "' OR 1=1 --".repeat(50), n: '=HYPERLINK("x")', r: 'javascript:alert(1)' });
		expect(JSON.stringify(a)).not.toMatch(/[<>'=(]/);
		expect(a.sumber.length).toBeLessThanOrEqual(40);
		expect(a.kampanye.length).toBeLessThanOrEqual(80);
		expect(a.perujuk).toBe('');
		expect(hostPerujuk('https://user:pw@evil.com/x?email=a@b.c')).not.toMatch(/pw|email/);
	});
	it('setiap pilihan di pembuat tautan kembali terbaca sama persis', () => {
		for (const [sumber, media] of TEMPAT_IKLAN) {
			const q = new URL(tautanIklan('https://x.id/w/lp/a', { sumber, media, kampanye: 'promo-lebaran', konten: 'video-1' })).searchParams;
			expect(asalKunjungan({ s: q.get('utm_source'), m: q.get('utm_medium'), k: q.get('utm_campaign'), n: q.get('utm_content') })).toMatchObject({ sumber, media, kampanye: 'promo-lebaran', konten: 'video-1' });
		}
	});
	it('kode WhatsApp dibaca dari berbagai tulisan', () => {
		expect(rapiKode('k7f3qx')).toBe('K7F3QX');
		expect(rapiKode('Halo, mau pesan.\n\nKode: K7F3QX')).toBe('K7F3QX');
		expect(rapiKode('K7F-3QX ')).toBe('K7F3QX');
		for (const x of ['', 'abc', 'O0I1L1', null]) expect(rapiKode(x)).toBe('');
	});
	it('CSV aman dibuka di Excel', () => {
		expect(selCsv('=1+1')).toBe("'=1+1");
		expect(selCsv('@SUM(A1)')).toBe("'@SUM(A1)");
		expect(selCsv('a,"b"')).toBe('"a,""b"""');
		expect(selCsv(-5)).toBe('-5');
		expect(keCsv([['a', 1], ['b', null]])).toBe('\ufeffa,1\r\nb,');
	});
	it('rapiKunci stabil bila dijalankan dua kali', () => { for (const x of ['Promo  Lebaran 50%', 'a__b--c', ' -x- ', 'Diskon Rp 5.000']) expect(rapiKunci(rapiKunci(x))).toBe(rapiKunci(x)); });
});

describe('Hitungan dashboard', () => {
	const nol = { konten: '', kunjungan: 0, klik: 0, kontak: 0, pesanan: 0, dibayar: 0, omzet: 0, biaya: 0 };
	const lap = (/** @type {any} */ r, /** @type {any[]} */ asal, /** @type {any} */ o = {}) => ({ ringkas: { kunjungan: 0, tertarik: 0, g50: 0, pesanan: 0, dibayar: 0, omzet: 0, ...r }, asal, perangkat: [], adaBiaya: true, ...o });
	it('pembagian dengan nol tidak pernah jadi angka palsu', () => {
		expect(bagi(5, 0)).toBeNull(); expect(perubahan(5, 0)).toBeNull(); expect(perubahan(15, 10)).toBe(50); expect(perubahan(0, 10)).toBe(-100);
		expect(ujungSumbu(0)).toBe(4); expect(ujungSumbu(37)).toBe(40); expect(ujungSumbu(1200000)).toBe(2000000);
		expect(ringkasAngka(1250000, true)).toBe('Rp 1,25 jt'); expect(tanggal('2026-03-05', true)).toBe('5 Mar 2026'); expect(hariKe('2026-12-22')).toBe(2);
	});
	it('kelompok per tempat jumlahnya sama dengan rinciannya', () => {
		const g = kelompokAsal([{ ...nol, sumber: 'tiktok', media: 'iklan', kampanye: 'a', konten: 'v1', kunjungan: 10, omzet: 5 }, { ...nol, sumber: 'tiktok', media: 'iklan', kampanye: 'a', biaya: 2 }, { ...nol, sumber: 'tiktok', media: 'iklan', kampanye: '', kunjungan: 3 }, { ...nol, sumber: 'langsung', media: 'langsung', kampanye: '', kunjungan: 7 }]);
		expect(g[0]).toMatchObject({ nama: 'Iklan TikTok', kunjungan: 13 });
		expect(g[0].rinci.reduce((/** @type {number} */ n, /** @type {any} */ r) => n + r.kunjungan, 0)).toBe(13);
		expect(g[0].rinci[0]).toMatchObject({ nama: 'a', omzet: 5, biaya: 2 }); // biaya promo bertemu dengan omzet versinya
		expect(g[0].rinci[0].versi).toHaveLength(1);
		expect(g[1].rinci).toHaveLength(0);
		expect(namaAsal({ sumber: 'google', media: 'pencarian' })).toBe('Google (pencarian)');
	});
	it('kesimpulan diam bila data sedikit, dan jujur soal iklan yang rugi', () => {
		expect(kesimpulan(lap({}, []), 'x')).toEqual([]);
		expect(kesimpulan(lap({ kunjungan: 5 }, []), 'x')[0].teks).toMatch(/Baru ada 5/);
		const w = kesimpulan(lap({ kunjungan: 100, tertarik: 1, g50: 10, omzet: 900 }, [{ ...nol, sumber: 'tiktok', media: 'iklan', kampanye: '', kunjungan: 60, omzet: 100, biaya: 500 }, { ...nol, sumber: 'google', media: 'iklan', kampanye: '', kunjungan: 40, omzet: 800, biaya: 200 }]), '7 hari').map((x) => x.teks).join('\n');
		expect(w).toMatch(/Iklan TikTok belum balik modal/); expect(w).toMatch(/Iklan Google menghasilkan Rp\s800/); expect(w).toMatch(/Hanya 1%/);
		expect(w).not.toMatch(/NaN|Infinity|undefined/);
	});
	it('skrip publik sah, kode pelacak bisa dimatikan, dan tidak mengirim alamat perujuk lengkap', () => {
		expect(() => new Function(SKRIP_PUBLIK)).not.toThrow();
		expect(SKRIP_PUBLIK).not.toMatch(/userAgent|document\.cookie/);
		expect(rapikan({}).wa.kode).toBe(true); expect(rapikan({ wa: { kode: false } }).wa.kode).toBe(false);
	});
});

describe.skipIf(!TEST_DB)('Analisis dengan database', () => {
	/** @type {any} */
	let db;
	/** @type {any} */
	let s;
	/** @type {any} */
	let eq;
	/** @type {any} */
	let A;
	/** @type {any} */
	let pool;
	/** @type {any} */
	let lihat;
	/** @type {any} */
	let hal;
	/** @type {any} */
	let co;
	const t = Date.now(), id = /** @type {Record<string, any>} */ ({});
	let urut = 0;
	const H = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
	const kunciBaru = () => { let n = ++urut, k = ''; for (let i = 0; i < 6; i++) { k = H[n % 31] + k; n = Math.floor(n / 31); } return k + [...String(t)].map((c) => H[Number(c)]).join('') + '2'; };
	/** @param {string} slug @param {any} isi @param {any} [o] */
	const kirim = async (slug, isi, { ua = UA, origin = 'http://x', user = null } = {}) => {
		const r = await lihat({ params: { pageSlug: slug }, url: new URL(`http://x/w/lp/${slug}/lihat`), locals: { user }, request: new Request('http://x/', { method: 'POST', headers: { 'user-agent': ua, origin }, body: typeof isi === 'string' ? isi : JSON.stringify(isi) }) });
		expect(r.status).toBe(204);
	};
	const kunjungan = async (/** @type {string} */ k) => (await pool.query('SELECT * FROM lp_kunjungan WHERE kunci = ?', [k]))[0];
	const hariIni = () => A.bacaRentang(new URLSearchParams('hari=1'));
	const lapor = (/** @type {number} */ u, /** @type {any} */ o = {}) => A.laporan(u, hariIni(), { daftarHalaman: [{ id: id.lpA, title: 'Halaman A' }], ...o });
	const beli = async (/** @type {string} */ toko, /** @type {string} */ produk, /** @type {string} */ lacak) => {
		const f = new FormData();
		for (const [k, v] of Object.entries({ customerName: 'Budi', customerPhone: '08123456789', shippingAddress: 'Jl', lacak, cartData: JSON.stringify([{ productId: produk, qty: 2 }]) })) f.set(k, v);
		await expect(co.placeOrder({ request: new Request('http://x/', { method: 'POST', body: f }), params: { domainSlug: toko } })).rejects.toMatchObject({ status: 303 });
		return (await pool.query('SELECT id, total_amount FROM ecommerce_orders ORDER BY id DESC LIMIT 1'))[0][0];
	};
	const aksi = async (/** @type {string} */ nama, /** @type {string} */ slug, /** @type {any} */ d) => { const f = new FormData(); for (const [k, v] of Object.entries(d)) f.set(k, String(v)); return hal.actions[nama]({ request: new Request('http://x/', { method: 'POST', body: f }), params: { slug }, cookies: {} }); };
	const muat = (/** @type {string} */ slug, /** @type {string} */ q = '') => hal.load({ params: { slug }, cookies: {}, url: new URL(`http://x/a?${q}`), depends: () => {} });

	beforeAll(async () => {
		s = await import('../lib/server/schema.js'); ({ db, pool } = await import('../lib/server/drizzle.js')); ({ eq } = await import('drizzle-orm'));
		A = await import('../lib/server/analisisLanding.js');
		lihat = (await import('../routes/w/lp/[pageSlug]/lihat/+server.js')).POST;
		hal = await import('../routes/(app)/ecommerce/[slug]/analisis/+page.server.js');
		co = (await import('../routes/store/[domainSlug]/checkout/+page.server.js')).actions;
		for (const x of ['A', 'B']) {
			const [u] = await db.insert(s.users).values({ username: `an${x}${t}`, email: `an${x}${t}@tes.local`, password: 'x' }); id[`u${x}`] = u.insertId;
			const [n] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: `Unit ${x}`, slug: `an${x}-${t}`.toLowerCase(), kategori: 'CAFE' }); id[`n${x}`] = n.insertId; id[`s${x}`] = `an${x}-${t}`.toLowerCase();
			await db.insert(s.products).values({ id: `p${x}${t}`, slug: `p${x}${t}`, nama: `Produk ${x}`, userId: u.insertId, unitId: n.insertId, hargaBeli: '1', hargaJual: '50000', stok: 100, jenis: 'BARANG_JADI' });
			await db.insert(s.ecommerceSettings).values({ unitId: n.insertId, storefrontName: x, domainSlug: `t${x}-${t}`.toLowerCase(), isActive: true }); id[`t${x}`] = `t${x}-${t}`.toLowerCase();
			const dok = rapikan({ wa: { nomor: '08123456789' }, bagian: [{ kolom: [{ isi: [{ jenis: 'tombol', id: 'tbl1', data: { teks: 'Pesan sekarang', aksi: { jenis: 'wa' } } }, { jenis: 'produk', id: 'prd1', data: {} }, { jenis: 'formulir', id: 'frm1', data: { kolom: [{ label: 'Nama', jenis: 'nama', wajib: true }] } }] }] }] });
			const [l] = await db.insert(s.landingPages).values({ unitId: n.insertId, title: `Halaman ${x}`, pageSlug: `lp${x}-${t}`.toLowerCase(), isActive: true, contentJson: dok }); id[`lp${x}`] = l.insertId; id[`ls${x}`] = `lp${x}-${t}`.toLowerCase();
		}
		saya.id = id.uA;
	}, 60000);
	afterAll(async () => { for (const u of [id.uA, id.uB]) if (u) await db.delete(s.users).where(eq(s.users.id, u)); await pool.end(); });

	it('satu kunjungan satu baris, walau kabarnya terkirim berkali-kali; nilainya hanya naik', async () => {
		const k = kunciBaru();
		await kirim(id.lsA, { k, m: 1, b: 1, a: { s: 'tiktok', m: 'iklan', k: 'Promo Lebaran' } });
		await kirim(id.lsA, { k, m: 1, b: 1, a: { s: 'google', m: 'iklan' } });
		await kirim(id.lsA, { k, g: 80, d: 40, c: [{ e: 'tbl1', r: '', j: 'wa' }] });
		await kirim(id.lsA, { k, g: 20, d: 10 });
		const r = await kunjungan(k);
		expect(r).toHaveLength(1);
		expect(r[0]).toMatchObject({ unit_id: id.nA, sumber: 'tiktok', media: 'iklan', kampanye: 'promo-lebaran', perangkat: 'hp', gulir: 80, detik: 40, klik_wa: 1 });
		expect(Object.keys(r[0]).join()).not.toMatch(/ip|agent|nama/i); // tidak ada kolom data pribadi
	});
	it('kiriman palsu dibuang tanpa galat', async () => {
		const n = async () => Number((await pool.query('SELECT COUNT(*) n FROM lp_kunjungan WHERE unit_id IN (?)', [[id.nA, id.nB]]))[0][0].n), awal = await n();
		const k = kunciBaru();
		await kirim(id.lsA, { k, m: 1 }, { ua: 'Googlebot/2.1 (+http://www.google.com/bot.html)' });
		await kirim(id.lsA, { k, m: 1 }, { ua: '' });
		await kirim(id.lsA, { k, m: 1 }, { origin: 'http://jahat.com' });
		await kirim(id.lsA, { k, m: 1 }, { user: /** @type {any} */ ({ id: id.uA }) }); // pemilik sendiri
		for (const x of ['{', '[]', 'null', '5', 'x'.repeat(5000)]) await kirim(id.lsA, x);
		for (const kk of ['', 'abc', "' OR 1=1 --aaaaaaaaa", { a: 1 }, ['x']]) await kirim(id.lsA, { k: kk, m: 1 });
		await kirim('tidak-ada', { k, m: 1 });
		await kirim(id.lsA, { k, g: 50, c: [{ e: 'tbl1', j: 'wa' }] }); // kabar lanjutan tanpa kunjungan
		expect(await n()).toBe(awal);
		await kirim(id.lsA, { k, m: 1, g: 1e9, d: -5, a: 'x' });
		expect((await kunjungan(k))[0]).toMatchObject({ gulir: 100, detik: 0, sumber: 'langsung' });
	});
	it('klik hanya untuk tombol yang ada, dan produk milik unit sendiri', async () => {
		const k = kunciBaru();
		await kirim(id.lsA, { k, m: 1 });
		await kirim(id.lsA, { k, c: [{ e: 'karangan', r: '', j: 'wa' }, { e: 'tbl1', j: 'jahat' }, { e: 'prd1', r: `pB${t}`, j: 'toko' }, { e: 'prd1', r: `pA${t}`, j: 'toko' }] });
		const [r] = await pool.query("SELECT elemen, rinci FROM lp_klik WHERE landing_page_id = ? AND elemen <> 'tbl1' ORDER BY rinci", [id.lpA]);
		expect(r).toEqual([{ elemen: 'prd1', rinci: '' }, { elemen: 'prd1', rinci: `pA${t}` }]);
		expect((await lapor(id.nA)).tombol.map((/** @type {any} */ x) => x.teks)).toContain('Beli Produk A');
	});
	it('omzet mengikuti status pesanan asli: lunas dihitung, batal langsung hilang', async () => {
		const k = kunciBaru();
		await kirim(id.lsA, { k, m: 1, a: { s: 'google', m: 'cpc', k: 'uji-omzet' } });
		const o = await beli(id.tA, `pA${t}`, `${id.lpA}.${k}`);
		const baris = async () => (await lapor(id.nA)).asal.find((/** @type {any} */ a) => a.kampanye === 'uji-omzet');
		expect(await baris()).toMatchObject({ kunjungan: 1, pesanan: 1, dibayar: 0, omzet: 0 });
		await pool.query("UPDATE ecommerce_orders SET payment_status = 'PAID' WHERE id = ?", [o.id]);
		expect(await baris()).toMatchObject({ pesanan: 1, dibayar: 1, omzet: 100000 });
		const l = await lapor(id.nA);
		expect(l.ringkas).toMatchObject({ omzet: 100000, omzetIklan: 100000, dibayarIklan: 1 });
		expect(l.asal.reduce((/** @type {number} */ n, /** @type {any} */ a) => n + a.kunjungan, 0)).toBe(l.ringkas.kunjungan);
		expect(l.perHalaman[0]).toMatchObject({ id: id.lpA, omzet: 100000 });
		await pool.query("UPDATE ecommerce_orders SET payment_status = 'FAILED' WHERE id = ?", [o.id]);
		expect(await baris()).toMatchObject({ pesanan: 1, dibayar: 0, omzet: 0 });
		await pool.query('DELETE FROM ecommerce_orders WHERE id = ?', [o.id]);
		expect(await baris()).toMatchObject({ pesanan: 0 });
	});
	it('kunjungan halaman unit lain tidak bisa ditempelkan ke pesanan, dan pesanan tetap berhasil', async () => {
		const k = kunciBaru();
		await kirim(id.lsB, { k, m: 1, a: { s: 'tiktok', m: 'iklan' } });
		for (const x of [`${id.lpB}.${k}`, `${id.lpA}.${k}`, `${id.lpA}.${kunciBaru()}`, "1.' OR 1=1", '', 'x'.repeat(9999)]) {
			const o = await beli(id.tA, `pA${t}`, x);
			expect((await pool.query('SELECT * FROM lp_pesanan WHERE order_id = ?', [o.id]))[0]).toHaveLength(0);
		}
	});
	it('formulir terkirim menandai kunjungannya sebagai kontak', async () => {
		const { actions } = await import('../routes/w/lp/[pageSlug]/+page.server.js');
		const k = kunciBaru(); await kirim(id.lsA, { k, m: 1 });
		const f = new FormData(); for (const [a, b] of Object.entries({ elemen: 'frm1', f0: 'Rina', kunci: k })) f.set(a, b);
		await expect(actions.kirim(/** @type {any} */ ({ request: new Request('http://x/', { method: 'POST', body: f }), params: { pageSlug: id.lsA }, url: new URL('http://x/w') }))).rejects.toMatchObject({ status: 303 });
		expect((await kunjungan(k))[0].kontak).toBe(1);
	});
	it('biaya dibagi rata per hari dan hanya bagian dalam rentang yang dihitung', async () => {
		const b = { mulai: '2026-01-01', sampai: '2026-01-10', biaya: 100000 };
		expect(A.biayaDalam(b, '2026-01-09', '2026-01-20')).toBeCloseTo(20000); expect(A.biayaDalam(b, '2026-02-01', '2026-02-02')).toBe(0);
		const { hariIni: h } = await muat(id.sA);
		for (const x of [{ sumber: 'mars', mulai: h, biaya: 1 }, { sumber: 'tiktok', mulai: '2026-02-31', biaya: 1 }, { sumber: 'tiktok', mulai: h, sampai: '2020-01-01', biaya: 1 }, { sumber: 'tiktok', mulai: h, biaya: '-5' }, { sumber: 'tiktok', mulai: h, biaya: '1e99' }, { sumber: 'tiktok', mulai: h, biaya: '' }]) expect((await aksi('biaya', id.sA, x)).status).toBe(400);
		expect(await aksi('biaya', id.sA, { sumber: 'tiktok', kampanye: 'Promo Lebaran', mulai: h, sampai: h, biaya: 'Rp 250.000' })).toMatchObject({ success: true });
		const l = await lapor(id.nA);
		expect(l.ringkas.biaya).toBe(250000);
		expect(l.asal.find((/** @type {any} */ a) => a.sumber === 'tiktok' && a.kampanye === 'promo-lebaran')).toMatchObject({ kunjungan: 1, biaya: 250000 });
		expect((await lapor(id.nA, { halaman: id.lpA })).ringkas.biaya).toBe(0); // biaya tidak diketahui per halaman
		for (const [a, b2] of [['1.500.000', 1500000], ['1,5jt', 1500000], ['75rb', 75000], ['150000', 150000], ['1.234,50', 1234], ['1.500.000,00', 1500000]]) expect(A.bacaRupiah(a)).toBe(b2);
		for (const a of ['abc', '-5', '', '5; DROP']) expect(A.bacaRupiah(a)).toBeNaN();
	});
	it('penjualan WhatsApp: lewat kode dan nominal, atau nomor transaksi kasir sekali saja', async () => {
		const k = kunciBaru(); await kirim(id.lsA, { k, m: 1, a: { s: 'facebook', m: 'ads', k: 'wa' } }); await kirim(id.lsA, { k, c: [{ e: 'tbl1', r: '', j: 'wa' }] });
		const kode = k.slice(0, 6);
		expect((await muat(id.sA, 'tab=whatsapp')).wa.klik.map((/** @type {any} */ x) => x.kode)).toContain(kode);
		expect((await aksi('penjualan', id.sA, { kode: 'ZZZZZZ', nominal: 5000 })).status).toBe(404);
		expect((await aksi('penjualan', id.sA, { kode, nominal: 'x' })).status).toBe(400);
		expect(await aksi('penjualan', id.sA, { kode: `Kode: ${kode.toLowerCase()}`, nominal: '75.000' })).toMatchObject({ success: true });
		const [o] = await db.insert(s.posOrders).values({ orderNumber: `POS-${t}`, unitId: id.nA, createdBy: id.uA, subtotal: '30000', total: '30000', status: 'PAID' });
		expect(await aksi('penjualan', id.sA, { kode, nomor: `POS-${t}` })).toMatchObject({ success: true });
		expect((await aksi('penjualan', id.sA, { kode, nomor: `POS-${t}` })).status).toBe(409);
		const baris = async () => (await lapor(id.nA)).asal.find((/** @type {any} */ a) => a.kampanye === 'wa');
		expect(await baris()).toMatchObject({ klik: 1, pesanan: 2, dibayar: 2, omzet: 105000 });
		await pool.query("UPDATE pos_orders SET status = 'REFUNDED' WHERE id = ?", [o.insertId]);
		expect(await baris()).toMatchObject({ dibayar: 1, omzet: 75000 });
	});
	it('pengguna lain tidak bisa melihat, mencatat, atau menghapus', async () => {
		await aksi('tautan', id.sA, { tempat: 'tiktok|iklan', kampanye: 'Rahasia', halaman: id.lpA });
		const [[b]] = await pool.query('SELECT id FROM lp_biaya WHERE unit_id = ?', [id.nA]), [[w]] = await pool.query("SELECT id FROM lp_pesanan WHERE unit_id = ? AND jenis = 'WA'", [id.nA]), [[l]] = await pool.query('SELECT id FROM lp_tautan WHERE unit_id = ?', [id.nA]);
		const [[k]] = await pool.query('SELECT kode FROM lp_kunjungan WHERE unit_id = ? LIMIT 1', [id.nA]);
		saya.id = id.uB;
		try {
			await expect(muat(id.sA)).rejects.toMatchObject({ status: 404 });
			expect((await aksi('biaya', id.sA, { sumber: 'tiktok', mulai: '2026-01-01', biaya: 1000 })).status).toBe(404);
			for (const [n, x] of [['hapusBiaya', b], ['hapusPenjualan', w], ['hapusTautan', l]]) { expect((await aksi(n, id.sA, x)).status).toBe(404); expect((await aksi(n, id.sB, x)).status).toBe(404); }
			expect((await aksi('tautan', id.sB, { tempat: 'tiktok|iklan', kampanye: 'x', halaman: id.lpA })).status).toBe(400);
			expect((await aksi('penjualan', id.sB, { kode: k.kode, nominal: 5000 })).status).toBe(404);
			expect((await aksi('penjualan', id.sB, { kode: k.kode, nomor: `POS-${t}` })).status).toBe(404);
			const d = await muat(id.sB, `halaman=${id.lpA}`);
			expect(d.pilih).toBeNull(); expect(JSON.stringify(d.laporan)).not.toMatch(/Halaman A|promo-lebaran|uji-omzet/); expect(d.laporan.ringkas.kunjungan).toBe(1);
			const { GET } = await import('../routes/(app)/ecommerce/[slug]/analisis/unduh/+server.js');
			await expect(GET(/** @type {any} */ ({ params: { slug: id.sA }, cookies: {}, url: new URL('http://x/') }))).rejects.toMatchObject({ status: 404 });
			saya.id = null; await expect(muat(id.sA)).rejects.toMatchObject({ status: 401 });
		} finally { saya.id = id.uA; }
		expect((await pool.query('SELECT COUNT(*) n FROM lp_biaya WHERE unit_id = ?', [id.nA]))[0][0].n).toBe(1);
	});
	it('rentang tanggal aneh tidak merusak halaman; unduhan berisi data yang sama', async () => {
		for (const q of ['hari=999', 'dari=x&sampai=y', 'dari=2026-02-31&sampai=2026-03-01', 'dari=2000-01-01&sampai=2999-01-01', 'dari=2999-01-01&sampai=2999-02-01', "halaman=1' OR 1=1", 'tab=jahat', 'hari=90']) { const d = await muat(id.sA, q); expect(d.laporan.harian).toHaveLength(d.rentang.hari); expect(d.rentang.hari).toBeLessThanOrEqual(400); }
		const { GET } = await import('../routes/(app)/ecommerce/[slug]/analisis/unduh/+server.js');
		const r = await GET(/** @type {any} */ ({ params: { slug: id.sA }, cookies: {}, url: new URL('http://x/?hari=1') })), isi = await r.text();
		expect(r.headers.get('cache-control')).toMatch(/no-store/); expect(isi).toMatch(/TikTok,Iklan,promo-lebaran,,1,1,0/);
	});
	it('pembanding hari ini hanya sampai jam yang sama kemarin', async () => {
		const { nowSqlWIB, tanggalWIBPlusHari } = await import('../lib/server/dateUtils.js');
		const kemarin = tanggalWIBPlusHari(-1), jam = nowSqlWIB().slice(11);
		const k = [kunciBaru(), kunciBaru()];
		for (const x of k) await kirim(id.lsA, { k: x, m: 1 });
		await pool.query("UPDATE lp_kunjungan SET tanggal = ?, waktu = ? WHERE kunci = ?", [kemarin, `${kemarin} 00:00:00`, k[0]]);
		await pool.query("UPDATE lp_kunjungan SET tanggal = ?, waktu = ? WHERE kunci = ?", [kemarin, `${kemarin} 23:59:59`, k[1]]);
		expect((await lapor(id.nA)).sebelumnya.kunjungan).toBe(jam >= '23:59:59' ? 2 : 1);
		await pool.query('DELETE FROM lp_kunjungan WHERE kunci IN (?)', [k]);
	});
	it('halaman dihapus: riwayatnya tetap ada; unit dihapus: semua datanya ikut terhapus', async () => {
		const awal = (await lapor(id.nA)).ringkas.kunjungan;
		await db.delete(s.landingPages).where(eq(s.landingPages.id, id.lpA));
		const l = await A.laporan(id.nA, hariIni(), { daftarHalaman: [] });
		expect(l.ringkas.kunjungan).toBe(awal); expect(l.perHalaman[0].judul).toBe('Halaman yang sudah dihapus');
		await db.delete(s.unitBisnis).where(eq(s.unitBisnis.id, id.nA));
		for (const x of ['lp_kunjungan', 'lp_klik', 'lp_pesanan', 'lp_biaya', 'lp_tautan']) expect((await pool.query(`SELECT COUNT(*) n FROM ${x} WHERE unit_id = ?`, [id.nA]))[0][0].n).toBe(0);
	});
});
