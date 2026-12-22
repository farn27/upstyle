/** Isi dan perintah editor landing page: pilihan, ubah, undo, salin, geser, dan simpan otomatis. */
import { BLOK, B } from '../blok.js';
import { ELEMEN, bagian, elemen, kolom, salinBaru, semuaElemen } from '../model.js';
import { hrefAksi, video } from '../alat.js';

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
	bisaMundur = $state(false);
	bisaMaju = $state(false);
	/** @type {any[]} */ produk = [];
	/** @type {string | null} */ toko = null;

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
		if (!kunci || kunci !== this.#kunci || kini - this.#waktu > 900) {
			this.#mundur.push(JSON.stringify(this.dok));
			if (this.#mundur.length > 100) this.#mundur.shift();
		}
		this.#maju = [];
		this.#kunci = kunci;
		this.#waktu = kini;
		kerja();
		this.#tandai();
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
		const jangkar = new Set(d.bagian.map((/** @type {any} */ b) => b.jangkar).filter(Boolean));
		const contoh = JSON.stringify(d.bagian).match(/Tempel ulasan asli|Nama pelanggan|Isi dengan angka asli|Tulis jawab|Ganti dengan|"(?:Tulis|Jelaskan|Sebutkan) [^"]{4,}/g);
		for (const e of semuaElemen(d)) {
			const cek = (/** @type {any} */ a, /** @type {string} */ nama) => {
				const url = hrefAksi(a, { wa: d.wa, toko: this.toko });
				if (a?.jenis === 'jangkar' ? !jangkar.has(url.slice(1)) : !url) h.push({ id: e.id, berat: true, pesan: a?.jenis === 'wa' ? `Tombol "${nama}" butuh nomor WhatsApp` : a?.jenis === 'toko' ? `Tombol "${nama}" butuh toko online yang aktif` : `Tombol "${nama}" belum punya tujuan` });
			};
			if (e.jenis === 'tombol') cek(e.data.aksi, e.data.teks);
			if (e.jenis === 'harga' && e.data.tombol) cek(e.data.aksi, `${e.data.tombol} (${e.data.nama})`);
			if (e.jenis === 'gambar' && !e.data.src) h.push({ id: e.id, berat: false, pesan: 'Ada gambar yang belum diisi' });
			if (e.jenis === 'gambar' && e.data.src.startsWith('/lp-contoh/')) h.push({ id: e.id, berat: false, pesan: 'Masih memakai gambar contoh' });
			if (e.jenis === 'video' && !video(e.data.url)) h.push({ id: e.id, berat: false, pesan: 'Tautan video belum diisi atau tidak dikenal' });
			if (e.jenis === 'hitung' && !e.data.sampai) h.push({ id: e.id, berat: false, pesan: 'Hitung mundur belum punya tanggal' });
			if (e.jenis === 'peta' && !e.data.alamat) h.push({ id: e.id, berat: false, pesan: 'Alamat peta belum diisi' });
			if (e.jenis === 'produk' && !this.produk.length) h.push({ id: e.id, berat: false, pesan: 'Belum ada produk aktif untuk ditampilkan' });
			else if (e.jenis === 'produk' && !(e.data.aksi === 'toko' && this.toko) && !d.wa?.nomor) h.push({ id: e.id, berat: true, pesan: 'Tombol beli produk butuh toko online aktif atau nomor WhatsApp' });
			if (e.jenis === 'testimoni' && /Tempel ulasan asli/.test(e.data.teks)) h.push({ id: e.id, berat: true, pesan: 'Testimoni masih berisi contoh' });
			if (e.jenis === 'statistik' && e.data.angka === '00') h.push({ id: e.id, berat: true, pesan: 'Angka penting masih berisi contoh' });
		}
		if (contoh?.length) h.push({ berat: false, pesan: `${contoh.length} teks petunjuk belum diganti` });
		if (!d.seo?.deskripsi) h.push({ berat: false, pesan: 'Deskripsi untuk Google dan WhatsApp belum diisi' });
		return h;
	}
}
