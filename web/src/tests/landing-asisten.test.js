/**
 * Asisten AI dan animasi landing page. Model AI diganti tiruan; yang diuji adalah penjagaannya: AI tidak bisa menulis kode,
 * tidak bisa mengarang angka atau izin tanpa ketahuan, dan tidak bisa menyentuh halaman orang lain.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { keV2, rapikan, semuaElemen } from '../lib/landing/model.js';
import { TEMPLATE, dokumenTemplate } from '../lib/landing/template.js';
import { BLOK } from '../lib/landing/blok.js';
import { teksPolos, warnaKontras } from '../lib/landing/alat.js';
import { bacaOperasi, bilangan, calonTemplate, isiDataAsli, kontras, pesanPerintah, pesanTulis, ringkasHalaman, tanpaSumber, terapkanOperasi, terapkanTulisan } from '../lib/landing/asisten.js';
import { GAYA_GERAK, gerak, terapkanGerak } from '../lib/landing/gerak.js';
import { SKRIP_PUBLIK } from '../lib/landing/skripPublik.js';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
process.env.GROQ_API_KEY = 'uji';
vi.mock('$env/dynamic/private', () => ({ env: process.env }));

const PRODUK = [{ id: 'a', nama: 'Croissant Mentega', hargaJual: '22000', foto: '/uploads/a.webp' }, { id: 'b', nama: 'Roti Cokelat', hargaJual: '12000', foto: null }];
/** @param {any} dok @param {(r: ReturnType<typeof ringkasHalaman>) => any[]} buat @param {any} [o] */
const jalankan = (dok, buat, o = {}) => { const r = ringkasHalaman(dok); const b = bacaOperasi({ ringkas: 'x', operasi: buat(r) }, r.peta); return { ...terapkanOperasi(dok, b.operasi, o), dibuang: b.dibuang }; };
/** Kode pendek milik elemen/section. @param {ReturnType<typeof ringkasHalaman>} r @param {string} id @param {string} [jalur] */
const kode = (r, id, jalur) => [...r.peta].find(([, v]) => v.id === id && v.jalur === jalur)?.[0];

describe('Animasi', () => {
	it('hanya nilai yang dikenal yang tersimpan', () => {
		const g = rapikan({ bagian: [{ gaya: { animasi: 'jahat', kurva: 'x', gerakLatar: 'zoom', jeda: 9999 }, kolom: [{ isi: [{ jenis: 'judul', data: { html: 'a' }, gaya: { animasi: 'huruf', tunda: -5, lama: 99999, ulang: 'url(x)', gulir: 'paralaks', sorot: '<x>', dariX: '1;color:red' } }, { jenis: 'gambar', data: { src: '/a.webp' }, gaya: { animasi: 'ketik' } }] }] }] });
		const [j, i] = semuaElemen(g);
		expect(g.bagian[0].gaya).not.toHaveProperty('animasi');
		expect(g.bagian[0].gaya.gerakLatar).toBe('zoom');
		expect(j.gaya).toMatchObject({ animasi: 'huruf', gulir: 'paralaks' });
		expect(JSON.stringify(j.gaya)).not.toMatch(/url|<x>|color/);
		expect(j.gaya.lama ?? 0).toBeLessThanOrEqual(10000);
		expect(gerak(i.gaya, { jenis: 'gambar' }).huruf).toBeFalsy(); // efek per huruf tidak ada artinya untuk gambar
		expect(JSON.stringify(gerak(j.gaya, { jenis: 'judul' }))).not.toMatch(/undefined|NaN/);
	});
	it('setiap gaya siap pakai tetap sah setelah dirapikan, dan bisa dimatikan', () => {
		for (const t of ['kopi', 'jasa', 'bio']) for (const g of GAYA_GERAK) {
			const d = keV2(dokumenTemplate(t, 'X'));
			terapkanGerak(d, g.kunci);
			expect(rapikan(d)).toEqual(rapikan(rapikan(d)));
			const bergerak = d.bagian.some((/** @type {any} */ b) => b.gaya.animasi || b.gaya.gerakLatar) || semuaElemen(d).some((e) => e.gaya.animasi || e.gaya.ulang || e.gaya.gulir);
			expect(bergerak, `${t} ${g.kunci}`).toBe(!!g.kunci);
		}
	});
	it('skrip halaman publik membawa pemicunya dan tetap skrip yang sah', () => {
		expect(SKRIP_PUBLIK).toContain('IntersectionObserver');
		expect(SKRIP_PUBLIK).not.toContain('</script');
		expect(() => new Function(SKRIP_PUBLIK)).not.toThrow();
	});
});

describe('Penjaga kejujuran', () => {
	it('membaca angka yang ditulis berbeda-beda', () => {
		expect([...bilangan('50rb, Rp 50.000, 1,5 juta, 30%')]).toEqual([50000, 1500000, 30]);
		expect(tanpaSumber('Mulai Rp 25.000', 'harga 25rb')).toEqual([]);
		expect(tanpaSumber('Pesan dalam 3 langkah', '')).toEqual([]);
		expect(tanpaSumber('Isi 6 kotak, 12 kota', 'isi 6, 12 kota')).toEqual([]);
	});
	it('menandai angka, izin, dan janji yang tidak disebut pemilik', () => {
		expect(tanpaSumber('Diskon 50% dan sudah bersertifikat halal', 'jual roti')).toEqual(['50%', 'bersertifikat', 'halal']);
		expect(tanpaSumber('Sudah halal', 'roti kami halal')).toEqual([]);
		expect(tanpaSumber('Dipercaya 5.000 pelanggan', 'jual roti')).toEqual(expect.arrayContaining(['5.000', 'Dipercaya']));
	});
});

describe('Operasi asisten', () => {
	const dok = () => rapikan(dokumenTemplate('bakery', 'Roti Ani'));
	it('mengganti tulisan, dan angka karangan ditandai belum benar', () => {
		const d = dok(), h1 = semuaElemen(d).find((e) => e.data.tag === 'h1');
		const a = jalankan(d, (r) => [{ op: 'teks', t: kode(r, h1.id, 'html'), isi: 'Roti hangat — tiap pagi' }]);
		const e1 = semuaElemen(a.dok).find((e) => e.id === h1.id);
		expect(e1).toMatchObject({ c: 'ai', data: { html: 'Roti hangat, tiap pagi' } });
		expect(a.catatan).toEqual([]);
		const b = jalankan(d, (r) => [{ op: 'teks', t: kode(r, h1.id, 'html'), isi: 'Diskon 40% untuk semua roti' }]);
		expect(semuaElemen(b.dok).find((e) => e.id === h1.id).c).toBe(true);
		expect(b.catatan.join()).toContain('40%');
		const c = jalankan(d, (r) => [{ op: 'teks', t: kode(r, h1.id, 'html'), isi: 'Diskon 40% untuk semua roti' }], { perintah: 'tulis diskon 40% di judul' });
		expect(semuaElemen(c.dok).find((e) => e.id === h1.id).c).toBe('ai');
		expect(semuaElemen(d).find((e) => e.id === h1.id)).toEqual(h1); // dokumen asal tidak berubah
	});
	it('tidak ada kode yang lolos lewat operasi apa pun', () => {
		const d = dok(), h1 = semuaElemen(d).find((e) => e.data.tag === 'h1'), tb = semuaElemen(d).find((e) => e.jenis === 'tombol');
		const h = jalankan(d, (r) => [
			{ op: 'teks', t: kode(r, h1.id, 'html'), isi: '<img src=x onerror=alert(1)><script>alert(1)</script>Halo' },
			{ op: 'gaya', id: kode(r, h1.id), gaya: { warna: 'red;background:url(//x)', gambar: 'https://jahat.id/x.png', animasi: 'x" onload="' } },
			{ op: 'tombol', e: kode(r, tb.id), tujuan: 'tautan', nilai: 'javascript:alert(1)' },
			{ op: 'tambah', blok: '__proto__', judul: 'x' }, { op: 'tambah', blok: 'faq', judul: '<b onclick=x>Tanya</b>', butir: [['<svg onload=x>Q', 'A']] },
			{ op: 'jalankan', kode: 'x' }, null, 'x', { op: 'hapus', id: 's999' }
		], { perintah: 'javascript:alert(1)' });
		expect(JSON.stringify(h.dok).match(/.{0,60}(onerror|<script|<svg|javascript:|jahat|onload|onclick).{0,40}/g)).toBeNull();
		expect(h.dibuang).toBe(5);
	});
	it('isi contoh yang belum diganti tetap ditandai, dan nama contoh tidak ikut', () => {
		const d = rapikan({ ...dok(), bagian: [{ kolom: [{ isi: [{ jenis: 'faq', c: true, data: { butir: [{ tanya: 'Contoh A', jawab: 'a' }, { tanya: 'Contoh B', jawab: 'b' }] } }] }] }] });
		const e = semuaElemen(d)[0];
		const satu = jalankan(d, (r) => [{ op: 'teks', t: kode(r, e.id, 'butir.0.tanya'), isi: 'Bisa kirim?' }]);
		expect(semuaElemen(satu.dok)[0].c).toBe(true);
		const semua = jalankan(d, (r) => ['butir.0.tanya', 'butir.0.jawab', 'butir.1.tanya', 'butir.1.jawab'].map((j) => ({ op: 'teks', t: kode(r, e.id, j), isi: `Tulisan ${j}` })));
		expect(semuaElemen(semua.dok)[0].c).toBe('ai');
		const k = jalankan(d, () => [{ op: 'tambah', blok: 'kutipan', judul: 'Dibuat dengan tangan' }]);
		expect(semuaElemen(k.dok).find((x) => x.jenis === 'kutipan').data).toMatchObject({ teks: 'Dibuat dengan tangan', sumber: '' });
		const h = jalankan(d, () => [{ op: 'tambah', blok: 'harga', judul: 'Paket', butir: [['Hemat', 'Rp 99.000']] }]);
		const harga = semuaElemen(h.dok).filter((x) => x.jenis === 'harga');
		expect(harga).toHaveLength(1);
		expect(harga[0]).toMatchObject({ c: true, data: { nama: 'Hemat', harga: 'Rp 99.000', coret: '', butir: [], tombol: 'Pilih Hemat' } });
		const tiga = jalankan(d, () => [{ op: 'tambah', blok: 'harga', judul: 'Paket', butir: [['Kecil', 'Rp 20.000', 'Isi 6; Kotak karton'], ['Besar', 'Rp 35.000', 'Isi 12']] }], { perintah: 'paket kecil 20rb isi 6, besar 35rb isi 12' });
		expect(semuaElemen(tiga.dok).filter((x) => x.jenis === 'harga').map((x) => [x.c, x.data.nama, x.data.butir.map((/** @type {any} */ y) => y.teks)])).toEqual([['ai', 'Kecil', ['Isi 6', 'Kotak karton']], ['ai', 'Besar', ['Isi 12']]]);
	});
	it('setiap blok bisa ditambah dan tetap sah', () => {
		const d = dok();
		for (const b of BLOK) {
			const h = jalankan(d, () => [{ op: 'tambah', blok: b.kunci, setelah: 's2', judul: 'Judul uji', teks: 'Isi uji', butir: [['Satu', 'Isi satu'], ['Dua', 'Isi dua']] }]);
			expect(h.dok.bagian.length, b.kunci).toBe(d.bagian.length + 1);
			expect(h.dok.bagian[2].kolom.length, b.kunci).toBeGreaterThan(0);
			expect(rapikan(h.dok)).toEqual(h.dok);
		}
	});
	it('pindah, hapus, dan tambah di akhir tetap di atas kaki halaman', () => {
		const d = dok(), id = d.bagian.map((/** @type {any} */ b) => b.id);
		const p = jalankan(d, () => [{ op: 'pindah', id: 's4', setelah: 's1' }, { op: 'hapus', id: 's5' }, { op: 'tambah', blok: 'faq', setelah: 'akhir', judul: 'Tanya jawab' }]);
		expect(p.dok.bagian[1].id).toBe(id[3]);
		expect(p.dok.bagian.some((/** @type {any} */ b) => b.id === id[4])).toBe(false);
		expect(p.dok.bagian.at(-1).nama).toBe('Kaki halaman');
		expect(p.ubahan).toHaveLength(3);
	});
	it('warna yang diminta selalu tetap terbaca', () => {
		const d = dok();
		const t = jalankan(d, () => [{ op: 'tema', warna: { latar: '#101010', teks: '#222222', lembut: '#1c1c1c' }, fontJudul: 'Bukan Huruf' }]).dok.tema;
		expect(kontras(t.teks, t.latar)).toBeGreaterThan(4.5);
		expect(kontras(t.teks, t.lembut)).toBeGreaterThan(4.5);
		expect(t.fontJudul).toBe(d.tema.fontJudul);
		const g = jalankan(d, () => [{ op: 'gaya', id: 's3', gaya: { latar: '#0b1f16' } }]).dok.bagian[2].gaya;
		expect(g.teks).toBe(warnaKontras('#0b1f16'));
	});
	it('nomor WhatsApp dan ulasan hanya dari pemilik', () => {
		const d = dok();
		expect(jalankan(d, () => [{ op: 'wa', nomor: '081200001111' }], { perintah: 'pasang nomor wa' }).dok.wa.nomor).toBe(d.wa.nomor);
		expect(jalankan(d, () => [{ op: 'wa', nomor: '081200001111' }], { perintah: 'nomor wa jadi 0812-0000-1111' }).dok.wa.nomor).toContain('812');
		const u = rapikan({ ...d, bagian: [...d.bagian, { kolom: [{ isi: [{ jenis: 'testimoni', data: { teks: 'contoh', nama: 'N' } }] }] }] });
		const e = semuaElemen(u).find((x) => x.jenis === 'testimoni');
		const h = jalankan(u, (r) => [{ op: 'teks', t: kode(r, e.id, 'teks'), isi: 'Rotinya enak sekali!' }]);
		expect(h.ubahan).toEqual([]);
		expect(h.catatan.join()).toContain('Ulasan');
	});
	it('gambaran halaman tetap ringkas untuk semua template dan tidak membawa nomor telepon', () => {
		for (const t of TEMPLATE.filter((x) => x.kunci !== 'kosong')) {
			const d = rapikan(dokumenTemplate(t.kunci, 'X')); d.wa.nomor = '081299998888';
			const { messages } = pesanPerintah({ dok: d, perintah: 'x' });
			expect(messages[1].content.length, t.kunci).toBeLessThan(15000);
			expect(JSON.stringify(messages)).not.toContain('99998888');
		}
	});
});

describe('Halaman baru dari data asli', () => {
	it('semua template: harga dan nama produk asli masuk, isi yang tak diketahui tidak ikut', () => {
		for (const t of TEMPLATE.filter((x) => x.kunci !== 'kosong')) {
			const { dok, tentang } = isiDataAsli(dokumenTemplate(t.kunci, 'Roti Ani'), { produk: PRODUK, dipilih: true, alamat: 'Jl. Uji 1', telepon: '0812' });
			const h = rapikan(dok), el = semuaElemen(h);
			expect(h.bagian.length, t.kunci).toBeGreaterThan(0);
			expect(el.filter((e) => ['testimoni', 'ulasan', 'statistik', 'kupon', 'hitung'].includes(e.jenis)), t.kunci).toEqual([]);
			for (const e of el.filter((x) => x.jenis === 'daftarHarga')) for (const b of e.data.butir) expect(['Rp 22.000', 'Rp 12.000'], t.kunci).toContain(b.harga);
			for (const e of el.filter((x) => x.jenis === 'harga')) expect(['Rp 22.000', 'Rp 12.000'], t.kunci).toContain(e.data.harga);
			const jangkar = h.bagian.map((/** @type {any} */ b) => b.jangkar);
			for (const e of el) if (e.data.aksi?.jenis === 'jangkar') expect(jangkar, t.kunci).toContain(e.data.aksi.nilai.replace(/^#/, ''));
			for (const b of h.bagian) expect(b.kolom.length, `${t.kunci} ${b.nama}`).toBeGreaterThan(0);
			for (const id of Object.keys(tentang)) expect(el.some((e) => e.id === id), t.kunci).toBe(true);
		}
	});
	it('tulisan AI masuk; yang tidak ditulis atau dikarang tetap bertanda contoh', () => {
		const asli = isiDataAsli(dokumenTemplate('bakery', 'Roti Ani'), { produk: PRODUK, dipilih: true });
		const { peta } = pesanTulis({ ...asli, usaha: 'Roti Ani', cerita: 'jual roti', produk: PRODUK });
		const el = semuaElemen(asli.dok), h1 = el.find((e) => e.data.tag === 'h1');
		const kodeH1 = [...peta].find(([, v]) => v.id === h1.id && v.jalur)?.[0] || '';
		const lain = [...peta].filter(([k, v]) => v.jalur && k !== kodeH1).map(([k]) => k);
		const h = terapkanTulisan(asli.dok, { tulisan: { [kodeH1]: 'Roti mentega dari dapur Ani', [lain[0]]: 'Sudah BPOM sejak 1998', t999: 'x' }, seo: { judul: 'Roti Ani', deskripsi: 'Terbaik nomor 1' } }, peta, 'Roti Ani jual roti');
		const hasil = semuaElemen(h.dok);
		expect(hasil.find((e) => e.id === h1.id)).toMatchObject({ c: 'ai' });
		expect(teksPolos(hasil.find((e) => e.id === h1.id).data.html)).toBe('Roti mentega dari dapur Ani');
		expect(h.perluCek).toBe(1);
		expect(hasil.filter((e) => e.c === true).length).toBeGreaterThan(2);
		expect(h.dok.seo.judul).toBe('Roti Ani');
		expect(h.dok.seo.deskripsi).not.toContain('nomor 1');
	});
	it('calon template mengikuti jenis usaha', () => {
		const c = (/** @type {string} */ x) => calonTemplate(TEMPLATE, x).slice(0, 4).map((t) => t.kunci);
		expect(c('laundry kiloan antar jemput')).toContain('laundry');
		expect(c('salon potong rambut dan creambath')).toContain('salon');
		expect(calonTemplate(TEMPLATE, 'zzzz').length).toBeGreaterThan(8);
	});
});

describe.skipIf(!TEST_DB)('Asisten dengan database', () => {
	let A = /** @type {any} */ (null), db = /** @type {any} */ (null), s = /** @type {any} */ (null), orm = /** @type {any} */ (null), redis = /** @type {any} */ (null);
	beforeAll(async () => {
		s = await import('../lib/server/schema.js'); ({ db } = await import('../lib/server/drizzle.js')); orm = await import('drizzle-orm');
		A = await import('../lib/server/landingAi.js'); ({ redis } = await import('../lib/server/redis.js'));
	});
	/** @param {(isi: any) => any} jawab */
	const model = (jawab) => vi.fn(async (_u, o) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(jawab(JSON.parse(o.body))) }, finish_reason: 'stop' }], usage: { total_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } }));
	it('membuat draf dengan harga asli, menghormati pemilik dan jatah paket', async () => {
		const t = Date.now();
		const [u] = await db.insert(s.users).values({ username: `ai${t}`, email: `ai${t}@x.id`, role: 'free' });
		const [n] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: 'Roti Uji', slug: `ai-${t}`, kategori: 'RETAIL_TOKO', telepon: '081234567890' });
		await db.insert(s.products).values([{ id: `ai1${t}`, unitId: n.insertId, userId: u.insertId, slug: `c${t}`, nama: 'Croissant Uji', hargaBeli: '10000', hargaJual: '22000', stok: 5, status: 'active' }, { id: `ai2${t}`, unitId: n.insertId, userId: u.insertId, slug: `d${t}`, nama: 'Donat Uji', hargaBeli: '4000', hargaJual: '9000', stok: 5, status: 'active' }]);
		try {
			await expect(A.unitUntukAI(db, u.insertId + 1, `ai-${t}`)).rejects.toMatchObject({ status: 404 });
			const unit = await A.unitUntukAI(db, u.insertId, `ai-${t}`), dasar = { userId: u.insertId, unit, cerita: 'Toko roti rumahan, dipanggang tiap pagi', produkIds: [`ai1${t}`] };
			await expect(A.pilihTemplate(db, { ...dasar, cerita: '', produkIds: ['bukan-punyaku'], unit: { ...unit, id: 0 } })).rejects.toThrow(/Ceritakan/);
			const pilih = await A.pilihTemplate(db, { ...dasar, fetchFn: model(() => ({ template: 'bakery', animasi: 'tenang', judul: 'Roti pagi' })) });
			expect(pilih).toMatchObject({ template: 'bakery', animasi: 'tenang', judul: 'Roti pagi' });
			// model memberi template karangan → tetap dapat calon yang nyata
			expect(TEMPLATE.some((x) => x.kunci === 'tidak-ada')).toBe(false);
			expect((await A.pilihTemplate(db, { ...dasar, fetchFn: model(() => ({ template: 'tidak-ada' })) })).template).not.toBe('tidak-ada');

			const f = model((b) => ({ tulisan: Object.fromEntries([...b.messages[1].content.matchAll(/\b(t\d+):"/g)].map((m) => [m[1], 'Tulisan uji'])), seo: { judul: 'Roti Uji', deskripsi: 'Roti rumahan' } }));
			const h = await A.buatHalamanAI(db, { ...dasar, template: 'bakery', animasi: 'tenang', judul: 'Roti pagi', fetchFn: f });
			const terkirim = f.mock.calls[0][1].body;
			expect(terkirim).toContain('Croissant Uji'); expect(terkirim).not.toContain('Donat Uji'); expect(terkirim).not.toContain('081234567890');
			const [baris] = await db.select().from(s.landingPages).where(orm.eq(s.landingPages.id, h.id));
			expect(baris).toMatchObject({ unitId: n.insertId, isActive: false, templateId: 'bakery' });
			const dok = keV2(typeof baris.contentJson === 'string' ? JSON.parse(baris.contentJson) : baris.contentJson);
			expect(JSON.stringify(dok)).toContain('Rp 22.000');
			expect(dok.wa.nomor).toContain('812');

			// ubah lewat perintah
			const p = await A.perintahHalaman(db, { userId: u.insertId, unit, perintah: 'judulnya jadi Roti hangat', dok, fetchFn: model((b) => ({ ringkas: 'Judul diganti.', operasi: [{ op: 'teks', t: b.messages[1].content.match(/judul\(h1\).*?(t\d+):/)[1], isi: 'Roti hangat' }] })) });
			expect(p.operasi).toHaveLength(1);
			expect(JSON.stringify(terapkanOperasi(dok, p.operasi, { sumber: p.sumber, perintah: 'x' }).dok)).toContain('Roti hangat');

			// AI gagal → jatah tidak terpotong
			const kunci = `rl:ai:lp:ubah:${u.insertId}`, sebelum = await redis?.zcard(kunci);
			await expect(A.perintahHalaman(db, { userId: u.insertId, unit, perintah: 'coba lagi', dok, fetchFn: vi.fn(async () => new Response('{}', { status: 400 })) })).rejects.toMatchObject({ name: 'LandingError' });
			expect(await redis?.zcard(kunci)).toBe(sebelum);

			if (!redis) return; // jatah dicatat di Redis
			// paket gratis: 5 halaman per hari, satu sudah terpakai
			for (let i = 0; i < 4; i++) await A.buatHalamanAI(db, { ...dasar, template: 'bakery', fetchFn: f });
			await expect(A.buatHalamanAI(db, { ...dasar, template: 'bakery', fetchFn: f })).rejects.toMatchObject({ status: 429 });
			expect(f).toHaveBeenCalledTimes(5);
		} finally {
			await db.delete(s.landingPages).where(orm.eq(s.landingPages.unitId, n.insertId));
			await db.delete(s.products).where(orm.eq(s.products.unitId, n.insertId));
			await db.delete(s.unitBisnis).where(orm.eq(s.unitBisnis.id, n.insertId));
			await db.delete(s.users).where(orm.eq(s.users.id, u.insertId));
		}
	}, 40000);
});
