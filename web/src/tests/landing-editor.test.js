/**
 * Editor landing page: isi dari pengguna aman ditampilkan, halaman lama tetap terbaca, draf terpisah dari yang terbit,
 * dan formulir masuk ke leads. Bagian database hanya jalan bila TEST_DATABASE_URL diset.
 */
import { describe, it, expect, vi } from 'vitest';
import { bersihkanHtml, gambarAman, hrefAksi, lacakAman, nomorWa, urlAman, video, warnaAman, warnaKontras } from '../lib/landing/alat.js';
import { keV2, rapikan, salinBaru, semuaElemen } from '../lib/landing/model.js';
import { TEMPLATE, cariTemplate, dokumenTemplate } from '../lib/landing/template.js';
import { BLOK, B } from '../lib/landing/blok.js';
import { ELEMEN, saringJadwal } from '../lib/landing/model.js';
import { existsSync } from 'node:fs';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
vi.mock('$env/dynamic/private', () => ({ env: process.env }));

describe('Isi halaman aman', () => {
	it('teks hanya menyisakan format sederhana', () => {
		expect(bersihkanHtml('<b onclick="x()">a</b><script>alert(1)</script><img src=x onerror=alert(1)>')).toBe('<b>a</b>');
		expect(bersihkanHtml('<a href="javascript:alert(1)">x</a>')).toBe('x');
		expect(bersihkanHtml('<a href="java&#115;cript:alert(1)">x</a>')).not.toContain('<a');
		expect(bersihkanHtml('<a href=\'https://a.id/"><script>\'>x</a>')).not.toMatch(/<script/);
		expect(bersihkanHtml('<svg/onload=alert(1)>')).not.toContain('<svg');
		expect(bersihkanHtml('<i>a<b>b')).toBe('<i>a<b>b</b></i>');
		const sekali = bersihkanHtml('5 < 6 & <u>7</u><br>x');
		expect(bersihkanHtml(sekali)).toBe(sekali);
	});
	it('tautan, gambar, warna, dan ID pelacak disaring', () => {
		for (const x of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', '//jahat.id', 'vbscript:x']) expect(urlAman(x)).toBe('');
		expect(urlAman('tokoku.com/promo')).toBe('https://tokoku.com/promo');
		expect(gambarAman('mailto:a@b.id')).toBe('');
		expect(warnaAman('red;background:url(x)')).toBe('');
		expect(lacakAman({ meta: "1');alert(1)//", google: 'G-ABC123', tiktok: '<x>' })).toEqual({ meta: '', google: 'G-ABC123', tiktok: '' });
		expect(lacakAman({ google: 'AW-123456/AbC-d_12' }).google).toBe('AW-123456/AbC-d_12');
		expect(video('https://youtu.be/dQw4w9WgXcQ')?.src).toContain('dQw4w9WgXcQ');
		expect(video('https://jahat.id/x')).toBeNull();
		expect(warnaKontras('#ffffff')).not.toBe('#ffffff');
		expect(warnaKontras('#000000')).toBe('#ffffff');
	});
	it('nomor WhatsApp dan tujuan tombol', () => {
		expect(nomorWa('0812-3456-7890')).toBe('6281234567890');
		expect(nomorWa('+62 812 3456 7890')).toBe('6281234567890');
		expect(hrefAksi({ jenis: 'wa', nilai: '', pesan: 'a b' }, { wa: { nomor: '081234567890' } })).toBe('https://wa.me/6281234567890?text=a%20b');
		expect(hrefAksi({ jenis: 'toko' }, { toko: null })).toBe('');
	});
	it('warna teks boleh, gaya lain dan tautan jahat di dalam daftar dibuang', () => {
		const w = bersihkanHtml('<span style="color:#cc0000;background:url(//x)">a</span>');
		expect(w).toMatch(/color: ?#cc0000/);
		expect(w).not.toMatch(/url|background/);
		const h = rapikan({ bagian: [{ kolom: [{ isi: [
			{ jenis: 'menu', data: { butir: [{ teks: 'a', tautan: 'javascript:alert(1)' }, { teks: 'b', tautan: '#faq' }] } },
			{ jenis: 'galeri', data: { gambar: [{ src: 'javascript:1', alt: 'x' }] } },
			{ jenis: 'tab', data: { butir: [{ judul: 'x', teks: '<img src=x onerror=alert(1)>', gambar: 'data:text/html,x' }] } }
		] }] }] });
		expect(JSON.stringify(h)).not.toMatch(/javascript:|data:text/);
		expect(JSON.stringify(h)).toContain('#faq');
	});
	it('section tampil sesuai jadwalnya', () => {
		const h = rapikan({ bagian: [{ nama: 'lewat', sampai: '2020-01-01T00:00', kolom: [] }, { nama: 'nanti', mulai: '2099-01-01T00:00', kolom: [] }, { nama: 'biasa', kolom: [] }] });
		expect(saringJadwal(h).bagian.map((/** @type {any} */ b) => b.nama)).toEqual(['biasa']);
	});
	it('dokumen sembarang dirapikan', () => {
		const h = rapikan({ bagian: [{ id: '"><x', gaya: { latar: 'x', gambar: 'javascript:1' }, kolom: [{ id: 'a', lebar: 99, isi: [{ id: 'a', jenis: 'tidak-ada' }, { id: 'a', jenis: 'gambar', data: { src: 'javascript:1', asing: 1 }, gaya: { ukuran: 'NaN', warna: '}' } }] }] }], lacak: 'x' });
		expect(h.bagian[0].id).toMatch(/^[\w-]+$/);
		expect(h.bagian[0].kolom[0].lebar).toBe(12);
		const [g] = semuaElemen(h);
		expect(g.data.src).toBe('');
		expect(g.data.asing).toBeUndefined();
		expect(g.gaya).toEqual({});
		// id kembar diganti: editor mencari simpul lewat id
		const [b] = h.bagian;
		expect(new Set([b.id, b.kolom[0].id, g.id]).size).toBe(3);
		expect(rapikan(null).bagian).toEqual([]);
	});
});

describe('Template dan halaman lama', () => {
	it('121 template siap pakai: kunci unik, foto ada, tautan menu hidup, satu judul utama', () => {
		const siap = TEMPLATE.filter((t) => t.kunci !== 'kosong');
		expect(siap.length).toBe(121);
		for (const daftar of [TEMPLATE.map((t) => t.kunci), TEMPLATE.map((t) => t.nama)]) expect(new Set(daftar).size).toBe(TEMPLATE.length);
		/** @type {string[]} */
		const salah = [];
		for (const t of siap) {
			const d = dokumenTemplate(t.kunci, 'Toko');
			const s = JSON.stringify(d);
			for (const [, f] of s.matchAll(/"(\/lp-foto\/[\w-]+\.webp)"/g)) if (!existsSync(`static${f}`) || !existsSync(`static${f.replace('.webp', '-k.webp')}`)) salah.push(`${t.kunci}: foto ${f}`);
			const jangkar = new Set(d.bagian.map((/** @type {any} */ b) => b.jangkar));
			for (const [, a] of s.matchAll(/"jenis":"jangkar","nilai":"#?([\w-]+)"/g)) if (!jangkar.has(a)) salah.push(`${t.kunci}: tombol ke ${a}`);
			for (const [, a] of s.matchAll(/"tautan":"#([\w-]+)"/g)) if (!jangkar.has(a)) salah.push(`${t.kunci}: menu ke ${a}`);
			if ((s.match(/"tag":"h1"/g) || []).length !== 1) salah.push(`${t.kunci}: jumlah h1`);
			if (/undefined|NaN/.test(s)) salah.push(`${t.kunci}: nilai rusak`);
		}
		expect(salah).toEqual([]);
	});

	it('setiap template dan blok utuh, tidak berubah saat dirapikan', () => {
		for (const t of TEMPLATE) {
			const d = dokumenTemplate(t.kunci, 'Kopi <Ibu>');
			expect(rapikan(d), t.kunci).toEqual(rapikan(rapikan(d)));
			expect(semuaElemen(rapikan(d)).length, t.kunci).toBe(semuaElemen(d).length);
			const jangkar = d.bagian.map((/** @type {any} */ b) => b.jangkar);
			for (const e of semuaElemen(d)) if (e.data.aksi?.jenis === 'jangkar') expect(jangkar, `${t.kunci}: ${e.data.teks}`).toContain(e.data.aksi.nilai);
		}
		for (const b of BLOK) expect(/** @type {any} */ (B)[b.kunci]({}).kolom.length, b.kunci).toBeGreaterThan(0);
		expect(cariTemplate('leadgen')?.kunci).toBe('kontak');
	});
	it('semua foto bawaan ada berkasnya, dan semua elemen terpakai aman', () => {
		const isi = JSON.stringify([TEMPLATE.map((t) => dokumenTemplate(t.kunci, 'X')), BLOK.map((b) => /** @type {any} */ (B)[b.kunci]({}))]);
		const foto = new Set(isi.match(/\/lp-(?:foto|contoh)\/[\w.-]+/g));
		expect(foto.size).toBeGreaterThan(40);
		for (const f of foto) expect(existsSync(`static${f}`), f).toBe(true);
		for (const j of Object.keys(ELEMEN)) expect(semuaElemen(rapikan({ bagian: [{ kolom: [{ isi: [{ jenis: j }] }] }] })), j).toHaveLength(1);
	});
	it('halaman versi lama menampilkan semua section, termasuk FAQ, harga, video, dan galeri', () => {
		const h = keV2({ globalSettings: { primaryColor: '#4f46e5' }, sections: [
			{ type: 'hero', data: { headline: 'Hai <b>', ctaText: 'Beli' } }, { type: 'faq', data: { items: [{ question: 'Q?', answer: 'A' }] } },
			{ type: 'pricing', data: { items: [{ name: 'P', price: 'Rp 1', features: ['x'] }] } }, { type: 'video', data: { videoUrl: 'https://youtu.be/dQw4w9WgXcQ' } },
			{ type: 'gallery', data: { images: ['https://a.id/1.jpg'] } }, { type: 'contact_form', data: {} }, { type: 'products', data: { columns: 3 } }, { type: 'testimonial', data: { items: [{ name: 'N', text: 'T', rating: 4 }] } }] });
		const j = semuaElemen(h).map((e) => e.jenis);
		for (const x of ['judul', 'faq', 'harga', 'video', 'galeri', 'formulir', 'produk', 'testimoni']) expect(j).toContain(x);
		expect(h.tema.utama).toBe('#4f46e5');
		expect(semuaElemen(h)[0].data.html).toBe('Hai &lt;b&gt;');
		expect(keV2({ sections: 'title,hero' }).bagian).toEqual([]); // isi dari aplikasi HP versi lama
	});
	it('salinan memakai id baru', () => {
		const a = B.harga();
		const b = salinBaru(a);
		const ids = (/** @type {any} */ x) => [x.id, ...x.kolom.flatMap((/** @type {any} */ k) => [k.id, ...k.isi.map((/** @type {any} */ e) => e.id)])];
		expect(ids(a).filter((i) => ids(b).includes(i))).toEqual([]);
	});
});

describe.skipIf(!TEST_DB)('Landing page di database', () => {
	it('draf → terbit, bentrok, alamat, formulir, dan milik orang lain', async () => {
		const s = await import('../lib/server/schema.js');
		const { db } = await import('../lib/server/drizzle.js');
		const { eq } = await import('drizzle-orm');
		const L = await import('../lib/server/landingPage.js');
		const t = Date.now();
		const [u] = await db.insert(s.users).values({ username: `le${t}`, email: `le${t}@x.id`, role: 'enterprise' });
		const [n1] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: 'LE 1', slug: `le1-${t}`, kategori: 'RETAIL_TOKO' });
		const [n2] = await db.insert(s.unitBisnis).values({ userId: u.insertId, namaUnit: 'LE 2', slug: `le2-${t}`, kategori: 'RETAIL_TOKO' });
		const unit = n1.insertId;
		const baca = (/** @type {number} */ id) => L.halamanMilik(db, unit, id);
		try {
			const a = await L.buatHalaman(db, { unitId: unit, judul: `Promo ${t}`, template: 'kontak', namaUnit: 'LE' });
			const b = await L.buatHalaman(db, { unitId: unit, judul: `Promo ${t}` });
			expect(b.pageSlug).not.toBe(a.pageSlug);
			await expect(L.halamanMilik(db, n2.insertId, a.id)).rejects.toMatchObject({ status: 404 });
			await expect(L.simpanHalaman(db, n2.insertId, a.id, { aksi: 'terbit' })).rejects.toMatchObject({ status: 404 });

			// terbit, lalu ubah draf: yang terbit tidak ikut berubah
			let h = await L.simpanHalaman(db, unit, a.id, { aksi: 'terbit', rev: 0 });
			expect(h).toMatchObject({ isActive: true, adaDraf: false, rev: 1 });
			const dok = L.dokEditor(await baca(a.id));
			const judulLama = semuaElemen(dok).find((e) => e.jenis === 'judul').data.html;
			semuaElemen(dok).find((e) => e.jenis === 'judul').data.html = 'Judul baru';
			h = await L.simpanHalaman(db, unit, a.id, { aksi: 'draf', dok, rev: 1 });
			expect(h).toMatchObject({ adaDraf: true, rev: 2 });
			const judul = (/** @type {any} */ d) => semuaElemen(d).find((e) => e.jenis === 'judul').data.html;
			expect(judul(L.dokTerbit(await baca(a.id)))).toBe(judulLama);
			expect(judul(L.dokEditor(await baca(a.id)))).toBe('Judul baru');
			await expect(L.simpanHalaman(db, unit, a.id, { aksi: 'draf', dok, rev: 1 })).rejects.toMatchObject({ status: 409 });
			await L.simpanHalaman(db, unit, a.id, { aksi: 'terbit', rev: 2 });
			expect(judul(L.dokTerbit(await baca(a.id)))).toBe('Judul baru');
			await expect(L.simpanHalaman(db, unit, a.id, { aksi: 'draf', alamat: b.pageSlug })).rejects.toMatchObject({ status: 409 });

			// formulir
			const form = semuaElemen(L.dokTerbit(await baca(a.id))).find((e) => e.jenis === 'formulir');
			const kirim = async (/** @type {Record<string, string>} */ x) => { const f = new FormData(); f.set('elemen', form.id); for (const [k, v] of Object.entries(x)) f.set(k, v); return L.terimaFormulir(db, await baca(a.id), f); };
			await expect(kirim({ f0: 'Ani' })).rejects.toMatchObject({ status: 400 });
			await expect(kirim({ f0: 'Ani', f1: '12', f2: 'Rumah' })).rejects.toThrow(/Nomor/);
			expect((await kirim({ f0: 'Robot', f1: '081234567890', f2: 'x', situs: 'http://x' })).robot).toBe(true);
			await kirim({ f0: 'Ani', f1: '081234567890', f2: 'Rumah', asal: 'source=meta' });
			const lead = await db.select().from(s.marketingLeads).where(eq(s.marketingLeads.landingPageId, a.id));
			expect(lead).toHaveLength(1);
			expect(lead[0]).toMatchObject({ firstName: 'Ani', phone: '081234567890', notes: 'Jenis pekerjaan: Rumah\nAsal iklan: source=meta' });
			expect((await L.statistikHalaman(db, [a.id]))[a.id].kontak).toBe(1);

			// produk: hanya yang aktif, id berupa teks, tanpa harga modal
			await db.insert(s.products).values(['A', 'B'].map((x) => ({ id: `LE${x}${t}`.slice(0, 30), userId: u.insertId, unitId: unit, nama: x, slug: `le-${x}-${t}`, hargaBeli: '5', hargaJual: '10', stok: '3', jenis: 'BARANG_JADI', status: x === 'A' ? 'active' : 'archived' })));
			const pilih = await L.dataPublik(db, unit, rapikan({ bagian: [{ kolom: [{ isi: [{ jenis: 'produk', data: { sumber: 'pilih', ids: [`LEA${t}`, `LEB${t}`] } }] }] }] }));
			expect(pilih.produk.map((p) => p.nama)).toEqual(['A']);
			expect(pilih.produk[0]).not.toHaveProperty('hargaBeli');

			const g = await L.gandakanHalaman(db, unit, a.id);
			expect((await baca(g.id)).isActive).toBeFalsy();
			await L.hapusHalaman(db, unit, a.id);
			await expect(baca(a.id)).rejects.toMatchObject({ status: 404 });
		} finally {
			await db.delete(s.unitBisnis).where(eq(s.unitBisnis.userId, u.insertId));
			await db.delete(s.users).where(eq(s.users.id, u.insertId));
		}
	});
});
