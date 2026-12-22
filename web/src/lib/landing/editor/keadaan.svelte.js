/** Isi dan perintah editor landing page: pilihan, ubah, undo, salin, geser, dan simpan otomatis. */
import { BLOK, B } from '../blok.js';
import { BISA_HP, ELEMEN, bagian, elemen, kolom, salinBaru, semuaElemen } from '../model.js';
import { hrefAksi, teksPolos, video } from '../alat.js';
import { terapkanOperasi } from '../asisten.js';

const polos = (/** @type {any} */ v) => $state.snapshot(v);

export class Editor {
	/** @type {any} */ dok = $state({ bagian: [], tema: {}, seo: {}, lacak: {}, wa: {} });
	/** @type {{ jenis: 'b' | 'k' | 'e', id: string } | null} */ pilih = $state(null);
	judul = $state('');
	alamat = $state('');
	aktif = $state(false);
	adaDraf = $state(false);
	/** @type {'tersimpan' | 'berubah' | 'menyimpan' | 'gagal' | 'bentrok'} */ status = $state('tersimpan');
	galat = $state('');
	/** Kanvas sedang menampilkan HP: ukuran, jarak, dan perataan disimpan khusus untuk HP. */
	hp = $state(false);
	/** Blok simpanan pengguna. @type {{ id: string, nama: string, isi: any }[]} */ blokSaya = $state([]);
	/** Percakapan dengan asisten AI; hilang saat editor ditutup. @type {any[]} */ obrolan = $state([]);
	/** Bertambah setiap dokumen berubah: tombol "Batalkan" asisten hanya berlaku bila belum ada perubahan lain. */ langkah = $state(0);
	bisaMundur = $state(false);
	bisaMaju = $state(false);
	/** @type {any[]} */ produk = [];
	/** @type {string | null} */ toko = null;
	/** Putar contoh gerak satu bagian di kanvas; diisi Editor.svelte. @type {((id: string) => void) | null} */ coba = null;

	#mundur = /** @type {string[]} */ ([]);
	#maju = /** @type {string[]} */ ([]);
	#kunci = '';
	#waktu = 0;
	#rev = 0;
	#versi = 0;
	/** @type {any} */ #jeda = null;
	/** @type {Promise<any>} */ #antre = Promise.resolve();
	#url = '';

	/** @param {any} data hasil load halaman @param {string} url alamat simpan */
	constructor(data, url) {
		this.dok = data.dok;
		this.judul = data.halaman.title;
		this.alamat = data.halaman.pageSlug;
		this.aktif = data.halaman.isActive;
		this.adaDraf = data.halaman.adaDraf;
		this.#rev = data.halaman.rev;
		this.produk = data.produk;
		this.toko = data.toko;
		this.#url = url;
	}

	// ── Riwayat ──────────────────────────────────────────────────────────
	/**
	 * Semua perubahan dokumen lewat sini. Perubahan beruntun dengan kunci sama (mis. menggeser penggaris) jadi satu langkah undo.
	 * @param {() => void} kerja @param {string} [kunci]
	 */
	ubah(kerja, kunci = '') {
		const kini = Date.now();
		if (!kunci || kunci !== this.#kunci || (kini - this.#waktu > 900 && !kunci.startsWith('tarik'))) {
			this.#mundur.push(JSON.stringify(this.dok));
			if (this.#mundur.length > 100) this.#mundur.shift();
		}
		this.#maju = [];
		this.#kunci = kunci;
		this.#waktu = kini;
		kerja();
		this.#tandai();
	}
	/** Ubah isi satu elemen; tandanya sebagai isi contoh ikut hilang. @param {any} e @param {() => void} kerja @param {string} [kunci] */
	ubahIsi(e, kerja, kunci = '') { this.ubah(() => { kerja(); delete e.c; }, kunci); }
	/** Kunci gaya yang berlaku di tampilan sekarang. @param {string} k */
	kunciGaya(k) { return this.hp && BISA_HP.includes(k) ? `${k}Hp` : k; }
	/** @param {any} simpul @param {string} k @param {any} v @param {string} [kunci] */
	aturGaya(simpul, k, v, kunci) {
		const n = this.kunciGaya(k);
		this.ubah(() => { if (v === undefined || v === '' || v === false) delete simpul.gaya[n]; else simpul.gaya[n] = v; }, kunci ?? `${simpul.id}.g.${n}`);
	}
	#pindahRiwayat(/** @type {string[]} */ dari, /** @type {string[]} */ ke) {
		const isi = dari.pop();
		if (!isi) return;
		ke.push(JSON.stringify(this.dok));
		this.dok = JSON.parse(isi);
		this.#kunci = '';
		if (this.pilih && !this.cari(this.pilih.id)) this.pilih = null;
		this.#tandai();
	}
	batal() { this.#pindahRiwayat(this.#mundur, this.#maju); }
	ulang() { this.#pindahRiwayat(this.#maju, this.#mundur); }
	#tandai() {
		this.#versi++;
		this.langkah++;
		this.bisaMundur = this.#mundur.length > 0;
		this.bisaMaju = this.#maju.length > 0;
		if (this.status === 'bentrok') return;
		this.status = 'berubah';
		clearTimeout(this.#jeda);
		this.#jeda = setTimeout(() => this.simpan(), 1500);
	}

	// ── Mencari ──────────────────────────────────────────────────────────
	/** @param {string} id @returns {{ jenis: 'b' | 'k' | 'e', b: any, k?: any, e?: any, larik: any[], i: number } | null} */
	cari(id) {
		for (const [bi, b] of this.dok.bagian.entries()) {
			if (b.id === id) return { jenis: 'b', b, larik: this.dok.bagian, i: bi };
			for (const [ki, k] of b.kolom.entries()) {
				if (k.id === id) return { jenis: 'k', b, k, larik: b.kolom, i: ki };
				const ei = k.isi.findIndex((/** @type {any} */ e) => e.id === id);
				if (ei >= 0) return { jenis: 'e', b, k, e: k.isi[ei], larik: k.isi, i: ei };
			}
		}
		return null;
	}
	get terpilih() { return this.pilih ? this.cari(this.pilih.id) : null; }
	/** @param {string | null} id */
	pilihId(id) {
		const t = id ? this.cari(id) : null;
		this.pilih = t && id ? { jenis: t.jenis, id } : null;
	}

	// ── Menyusun ─────────────────────────────────────────────────────────
	/** Tempat menaruh elemen bila hanya diklik, bukan digeser: setelah yang dipilih. */
	#tujuan() {
		const t = this.terpilih;
		if (t?.jenis === 'e') return { kolomId: t.k.id, i: t.i + 1 };
		if (t?.jenis === 'k') return { kolomId: t.k.id, i: t.k.isi.length };
		if (t?.jenis === 'b') { const k = t.b.kolom.at(-1); return { kolomId: k.id, i: k.isi.length }; }
		return null;
	}
	/** @param {string} jenis @param {{ kolomId: string, i: number } | null} [ke] */
	tambahElemen(jenis, ke = this.#tujuan()) { this.sisip(elemen(jenis), ke); }
	/** @param {any} e @param {{ kolomId: string, i: number } | null} [ke] */
	sisip(e, ke = this.#tujuan()) {
		this.ubah(() => {
			const k = ke && this.cari(ke.kolomId)?.k;
			if (k) k.isi.splice(ke.i, 0, e);
			else this.dok.bagian.push(bagian([kolom([e])]));
		});
		this.pilihId(e.id);
	}
	/** @param {any} b @param {number} [i] */
	sisipBagian(b, i) {
		const t = this.terpilih;
		const letak = i ?? (t ? this.dok.bagian.findIndex((/** @type {any} */ x) => x.id === t.b.id) + 1 : this.dok.bagian.length);
		this.ubah(() => this.dok.bagian.splice(letak, 0, b));
		this.pilihId(b.id);
	}
	/** @param {string} kunci @param {number} [i] */
	tambahBlok(kunci, i) {
		if (BLOK.some((x) => x.kunci === kunci)) this.sisipBagian(/** @type {any} */ (B)[kunci]({}), i);
	}
	/** @param {number[]} lebar @param {number} [i] */
	tambahSusunan(lebar, i) { this.sisipBagian(bagian(lebar.map((l) => kolom([], l))), i); }

	/** Pindahkan section atau elemen ke sebelah simpul lain (panel Lapisan). @param {string} id @param {string} sasaran */
	pindahKe(id, sasaran) {
		const a = this.cari(id), b = this.cari(sasaran);
		if (!a || !b || id === sasaran) return;
		if (a.jenis === 'b') this.ubah(() => { const j = this.dok.bagian.findIndex((/** @type {any} */ x) => x.id === b.b.id); const [x] = a.larik.splice(a.i, 1); a.larik.splice(j, 0, x); });
		else if (a.jenis === 'e' && b.jenis !== 'b') this.pindahElemen(id, b.jenis === 'k' ? { kolomId: b.k.id, i: 0 } : { kolomId: b.k.id, i: b.i });
	}
	/** Pindahkan elemen ke kolom/posisi lain. @param {string} id @param {{ kolomId: string, i: number }} ke */
	pindahElemen(id, ke) {
		const dari = this.cari(id);
		const tujuan = this.cari(ke.kolomId)?.k;
		if (dari?.jenis !== 'e' || !tujuan) return;
		const i = dari.k.id === ke.kolomId && dari.i < ke.i ? ke.i - 1 : ke.i;
		if (dari.k.id === ke.kolomId && i === dari.i) return;
		this.ubah(() => { const [e] = dari.larik.splice(dari.i, 1); this.cari(ke.kolomId)?.k.isi.splice(i, 0, e); });
		this.pilihId(id);
	}
	/** Naik/turun satu langkah; elemen di ujung kolom berpindah ke kolom sebelah. @param {string} id @param {-1 | 1} arah */
	geser(id, arah) {
		const t = this.cari(id);
		if (!t) return;
		const j = t.i + arah;
		if (j >= 0 && j < t.larik.length) this.ubah(() => { const [x] = t.larik.splice(t.i, 1); t.larik.splice(j, 0, x); });
		else if (t.jenis === 'e') {
			const semua = this.dok.bagian.flatMap((/** @type {any} */ b) => b.kolom);
			const k = semua[semua.findIndex((/** @type {any} */ x) => x.id === t.k.id) + arah];
			if (k) this.pindahElemen(id, { kolomId: k.id, i: arah > 0 ? 0 : k.isi.length });
		}
	}
	/** @param {string} id */
	gandakan(id) {
		const t = this.cari(id);
		if (!t) return;
		const baru = salinBaru(polos(t.larik[t.i]));
		if (t.jenis === 'b') baru.jangkar = '';
		this.ubah(() => t.larik.splice(t.i + 1, 0, baru));
		this.pilihId(baru.id);
	}
	/** @param {string} id */
	hapus(id) {
		const t = this.cari(id);
		if (!t || (t.jenis === 'k' && t.b.kolom.length === 1)) return;
		this.ubah(() => t.larik.splice(t.i, 1));
		this.pilihId(t.jenis === 'b' ? null : t.jenis === 'k' ? t.b.id : (t.k.isi[Math.min(t.i, t.k.isi.length - 1)]?.id ?? t.k.id));
	}
	/** Salin tampilan saja (warna, ukuran, jarak), bukan isinya. */
	salinGaya() { const t = this.terpilih; if (t) try { localStorage.setItem('lp_gaya', JSON.stringify({ jenis: t.jenis, isi: polos(t.larik[t.i].gaya), varian: t.e?.data.varian })); } catch { /* penuh */ } }
	tempelGaya() {
		const t = this.terpilih;
		/** @type {any} */ let g;
		try { g = JSON.parse(localStorage.getItem('lp_gaya') || 'null'); } catch { return; }
		if (!t || g?.jenis !== t.jenis) return;
		this.ubah(() => { t.larik[t.i].gaya = g.isi; if (g.varian && t.e?.jenis === 'tombol') t.e.data.varian = g.varian; });
	}
	/** Geser batas dua kolom bersebelahan. @param {any} b @param {number} i @param {number} kiri @param {number} kanan @param {string} kunci */
	bagiKolom(b, i, kiri, kanan, kunci) { if (b.kolom[i].lebar !== kiri) this.ubah(() => { b.kolom[i].lebar = kiri; b.kolom[i + 1].lebar = kanan; }, kunci); }

	// ── Blok simpanan & riwayat versi (di server, ikut ke perangkat lain) ─
	/** @param {string} jalur @param {RequestInit} [opsi] */
	async #server(jalur, opsi) {
		try { return await (await fetch(this.#url.replace(/simpan$/, jalur), { ...opsi, headers: { 'content-type': 'application/json' } })).json(); } catch { return { success: false, pesan: 'Tidak tersambung. Coba lagi.' }; }
	}
	async muatBlok() { const h = await this.#server('blok'); if (h.success) this.blokSaya = h.data; return h; }
	/** @param {string} nama */
	async simpanBlok(nama) {
		const t = this.terpilih;
		if (!t) return { success: false, pesan: 'Pilih section dulu' };
		const h = await this.#server('blok', { method: 'POST', body: JSON.stringify({ nama, isi: polos(t.b) }) });
		if (h.success) this.blokSaya = [h.data, ...this.blokSaya];
		return h;
	}
	/** @param {string} id */
	async hapusBlok(id) { const h = await this.#server('blok', { method: 'DELETE', body: JSON.stringify({ id }) }); if (h.success) this.blokSaya = this.blokSaya.filter((x) => x.id !== id); return h; }
	daftarVersi() { return this.#server('versi'); }
	/** @param {string} id */
	async pulihkan(id) {
		const h = await this.#server(`versi?id=${encodeURIComponent(id)}`);
		if (h.success) { this.ubah(() => { this.dok = h.data; }); this.pilih = null; }
		return h;
	}

	// ── Asisten AI ───────────────────────────────────────────────────────
	/** Kirim perintah, lalu terapkan operasinya sebagai satu langkah undo. @param {string} perintah @returns {Promise<any>} */
	async perintahkan(perintah) {
		const lama = this.obrolan.filter((x) => x.status === 'jadi').slice(-4).map((x) => ({ perintah: x.perintah, ringkas: x.ringkas }));
		this.obrolan.push({ perintah, status: 'tunggu' });
		const o = this.obrolan[this.obrolan.length - 1];
		const h = await this.#server('asisten', { method: 'POST', body: JSON.stringify({ perintah, dok: polos(this.dok), pilih: this.pilih?.id ?? null, riwayat: lama }) });
		if (!h.success) return Object.assign(o, { status: 'gagal', pesan: h.pesan || 'Belum berhasil. Coba lagi sebentar.' });
		// Diterapkan ke isi yang sekarang, bukan yang dikirim: pemilik mungkin sempat mengubah hal lain sambil menunggu
		const j = terapkanOperasi(polos(this.dok), h.data.operasi, { sumber: h.data.sumber, perintah });
		if (j.ubahan.length) {
			this.ubah(() => { this.dok = j.dok; });
			if (this.pilih && !this.cari(this.pilih.id)) this.pilih = null;
		}
		return Object.assign(o, { status: 'jadi', ringkas: h.data.ringkas || (j.ubahan.length ? 'Selesai.' : 'Tidak ada yang diubah.'), tanya: h.data.tanya, ubahan: j.ubahan, catatan: [...new Set([...j.catatan, ...h.data.catatan])], sisa: h.data.sisa, langkah: this.langkah, gerak: h.data.operasi.some((/** @type {any} */ x) => x.op === 'animasi') });
	}

	/** Ganti susunan kolom; isi kolom yang hilang digabung ke kolom terakhir. @param {any} b @param {number[]} lebar */
	susun(b, lebar) {
		this.ubah(() => {
			const sisa = b.kolom.slice(lebar.length).flatMap((/** @type {any} */ k) => k.isi);
			b.kolom = lebar.map((l, i) => (b.kolom[i] ? { ...b.kolom[i], lebar: l } : kolom([], l)));
			b.kolom.at(-1).isi.push(...sisa);
		});
		if (this.pilih && !this.cari(this.pilih.id)) this.pilihId(b.id);
	}

	// ── Papan klip (bisa antarhalaman di browser yang sama) ───────────────
	salin() {
		const t = this.terpilih;
		if (!t) return false;
		try { localStorage.setItem('lp_klip', JSON.stringify({ jenis: t.jenis, isi: polos(t.larik[t.i]) })); return true; } catch { return false; }
	}
	tempel() {
		/** @type {any} */
		let k;
		try { k = JSON.parse(localStorage.getItem('lp_klip') || 'null'); } catch { return; }
		if (!k?.isi) return;
		const isi = salinBaru(k.isi);
		if (k.jenis === 'b') this.sisipBagian(isi);
		else if (k.jenis === 'e' && ELEMEN[isi.jenis]) this.sisip(isi);
		else if (k.jenis === 'k') {
			const t = this.terpilih;
			if (!t) return this.sisipBagian(bagian([isi]));
			this.ubah(() => t.b.kolom.splice(t.jenis === 'b' ? t.b.kolom.length : t.b.kolom.findIndex((/** @type {any} */ x) => x.id === t.k.id) + 1, 0, isi));
			this.pilihId(isi.id);
		}
	}

	// ── Simpan ───────────────────────────────────────────────────────────
	/** Kiriman diantre satu per satu supaya simpan otomatis tidak saling mendahului. @param {string} [aksi] @param {any} [lain] @returns {Promise<any>} */
	simpan(aksi = 'draf', lain = {}) {
		clearTimeout(this.#jeda);
		const kirim = async () => {
			if (this.status === 'bentrok') return { success: false, pesan: this.galat };
			const versi = this.#versi;
			this.status = 'menyimpan';
			/** @type {any} */
			let h;
			try {
				const bawaDok = aksi === 'draf' || aksi === 'terbit';
				const r = await fetch(this.#url, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ aksi, rev: this.#rev, judul: this.judul, ...(bawaDok ? { dok: this.dok } : {}), ...lain }) });
				h = await r.json();
				if (r.status === 409 && !lain.alamat) { this.status = 'bentrok'; this.galat = h.pesan; return h; }
			} catch {
				h = { success: false, pesan: 'Tidak tersambung. Perubahan masih ada di layar ini dan akan disimpan ulang.' };
			}
			if (!h.success) {
				this.galat = h.pesan;
				this.status = lain.alamat ? (this.#versi ? 'berubah' : 'tersimpan') : 'gagal';
				if (!lain.alamat) this.#jeda = setTimeout(() => this.simpan(), 8000);
				return h;
			}
			this.#rev = h.rev;
			this.aktif = h.isActive;
			this.adaDraf = h.adaDraf;
			this.alamat = h.pageSlug;
			this.galat = '';
			if (versi === this.#versi || aksi === 'buang') this.status = 'tersimpan';
			else { this.status = 'berubah'; this.#jeda = setTimeout(() => this.simpan(), 1500); }
			return h;
		};
		const hasil = this.#antre.then(kirim, kirim);
		this.#antre = hasil;
		return hasil;
	}
	/** Nama halaman diubah: simpan bersama draf. */
	namaBerubah() { this.#tandai(); }

	// ── Pemeriksaan sebelum terbit ────────────────────────────────────────
	/** @returns {{ pesan: string, id?: string, berat: boolean }[]} */
	periksa() {
		/** @type {{ pesan: string, id?: string, berat: boolean }[]} */
		const h = [];
		const d = this.dok;
		if (!d.bagian.length) return [{ pesan: 'Halaman masih kosong', berat: true }];
		/** @type {string[]} Digabung jadi satu peringatan: satu nomor membereskan semuanya. */
		const tanpaWa = [];
		const jangkar = new Set(d.bagian.map((/** @type {any} */ b) => b.jangkar).filter(Boolean));
		for (const e of semuaElemen(d)) {
			const cek = (/** @type {any} */ a, /** @type {string} */ nama) => {
				if (a?.jenis === 'wa' && !hrefAksi(a, { wa: d.wa, toko: this.toko })) { tanpaWa.push(e.id); return; }
				const url = hrefAksi(a, { wa: d.wa, toko: this.toko });
				if (a?.jenis === 'jangkar' ? !jangkar.has(url.slice(1)) : !url) h.push({ id: e.id, berat: true, pesan: a?.jenis === 'toko' ? `Tombol "${nama}" butuh toko online yang aktif` : `Tombol "${nama}" belum punya tujuan` });
			};
			if (e.jenis === 'tombol') cek(e.data.aksi, e.data.teks);
			if (e.jenis === 'harga' && e.data.tombol) cek(e.data.aksi, `${e.data.tombol} (${e.data.nama})`);
			if (e.jenis === 'gambar' && !e.data.src) h.push({ id: e.id, berat: false, pesan: 'Ada gambar yang belum diisi' });
			if (e.jenis === 'gambar' && /^\/lp-(contoh|foto)\//.test(e.data.src) && e.c) h.push({ id: e.id, berat: false, pesan: 'Masih memakai gambar contoh' });
			if (e.jenis === 'video' && !video(e.data.url)) h.push({ id: e.id, berat: true, pesan: 'Tautan video belum diisi atau tidak dikenal, jadi videonya tidak akan tampil' });
			if (e.jenis === 'hitung' && !e.data.sampai) h.push({ id: e.id, berat: true, pesan: 'Hitung mundur belum punya tanggal, jadi tidak akan tampil' });
			if (e.jenis === 'peta' && !e.data.alamat) h.push({ id: e.id, berat: true, pesan: 'Alamat peta belum diisi, jadi petanya tidak akan tampil' });
			if (e.jenis === 'produk' && !this.produk.length) h.push({ id: e.id, berat: false, pesan: 'Belum ada produk aktif untuk ditampilkan' });
			else if (e.jenis === 'produk' && !(e.data.aksi === 'toko' && this.toko) && !d.wa?.nomor) h.push({ id: e.id, berat: true, pesan: 'Tombol beli produk butuh toko online aktif atau nomor WhatsApp' });
			if ((e.jenis === 'testimoni' || e.jenis === 'ulasan') && /Tempel ulasan asli/.test(JSON.stringify(e.data))) h.push({ id: e.id, berat: true, pesan: 'Testimoni masih berisi contoh' });
			if (e.jenis === 'statistik' && e.data.angka === '00') h.push({ id: e.id, berat: true, pesan: 'Angka penting masih berisi contoh' });
		}
		if (tanpaWa.length) h.unshift({ id: tanpaWa[0], berat: true, pesan: `${tanpaWa.length} tombol butuh nomor WhatsApp. Isi sekali di Halaman › WhatsApp.` });
		// Teks bawaan template ditandai `c` sampai diubah, supaya klaim contoh tidak ikut tayang tanpa sengaja
		const BERTEKS = ['judul', 'teks', 'daftar', 'kotak', 'lencana', 'faq', 'harga', 'kartu', 'kutipan', 'tab', 'tabel', 'linimasa', 'kemajuan', 'daftarHarga', 'kupon', 'berjalan'];
		const contoh = semuaElemen(d).filter((e) => e.c === true && BERTEKS.includes(e.jenis));
		const dariAi = semuaElemen(d).filter((e) => e.c === 'ai');
		if (dariAi.length) h.push({ id: dariAi[0].id, berat: false, pesan: `${dariAi.length} bagian ditulis AI. Baca ulang dan pastikan semuanya benar.` });
		if (contoh.length) h.push({ id: contoh[0].id, berat: true, pesan: `${contoh.length} bagian masih berisi tulisan contoh, mulai dari "${teksPolos(contoh[0].data.html || contoh[0].data.judul || contoh[0].data.teks || contoh[0].data.nama || '').slice(0, 40) || ELEMEN[contoh[0].jenis].label}"` });
		if (semuaElemen(d).filter((e) => e.jenis === 'judul' && e.data.tag === 'h1').length > 1) h.push({ berat: false, pesan: 'Ada lebih dari satu judul H1. Google lebih mudah membaca satu saja.' });
		const tanpaKet = semuaElemen(d).filter((e) => e.jenis === 'gambar' && e.data.src && !e.data.alt);
		if (tanpaKet.length) h.push({ id: tanpaKet[0].id, berat: false, pesan: `${tanpaKet.length} foto belum punya keterangan` });
		if (!d.seo?.deskripsi) h.push({ berat: false, pesan: 'Deskripsi untuk Google dan WhatsApp belum diisi' });
		return h;
	}
}
