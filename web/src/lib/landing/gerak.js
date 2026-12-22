/**
 * Animasi landing page. Semua efek hanya memakai transform, opacity, dan clip-path (dikerjakan kartu grafis), jadi tetap
 * ringan di HP murah. Aturan CSS-nya di halaman.css, pemicunya di pasangGerak().
 *
 * gaya.animasi  = cara muncul saat digulir      gaya.ulang = gerak yang terus berjalan
 * gaya.gulir    = gerak mengikuti guliran       gaya.sorot = saat disorot kursor
 */
import { angka } from './alat.js';

/** Cara muncul: [kunci, nama, keadaan awal]. x/y dalam px, s = skala, p = putar (derajat), k = kabur (px). @type {[string, string, any][]} */
const MASUK = [
	['muncul', 'Pudar', {}], ['naik', 'Dari bawah', { y: 34 }], ['turun', 'Dari atas', { y: -34 }], ['kiri', 'Dari kiri', { x: -46 }], ['kanan', 'Dari kanan', { x: 46 }],
	['besar', 'Membesar', { s: 0.9 }], ['kecil', 'Mengecil', { s: 1.12 }], ['kabur', 'Dari kabur', { k: 14, y: 10 }], ['ayun', 'Berayun', { y: 30, p: -5 }], ['letup', 'Meletup', { s: 0.6 }],
	['tirai', 'Tirai naik', {}], ['sapu', 'Tersapu', {}], ['sendiri', 'Buat sendiri', {}]
];
/** Khusus judul dan teks: tulisannya dipecah saat dimainkan, lalu dikembalikan utuh. */
const MASUK_TEKS = [['kata', 'Kata demi kata'], ['topeng', 'Kata dari balik garis'], ['huruf', 'Huruf demi huruf'], ['ketik', 'Diketik']];
export const ANIMASI = MASUK.map(([k]) => k);
export const ANIMASI_TEKS = MASUK_TEKS.map(([k]) => k);
export const PILIHAN_MASUK = [['', 'Tidak'], ...MASUK.map(([k, n]) => [k, n])];
export const PILIHAN_TEKS = MASUK_TEKS;
/** Jeda bawaan antarkata/huruf dan antarelemen (milidetik) */
const JEDA = { kata: 60, topeng: 75, huruf: 26, ketik: 48, urut: 90 };

/** [kunci, nama, lama satu putaran dalam milidetik] @type {[string, string, number][]} */
const TERUS = [['apung', 'Mengapung', 5000], ['denyut', 'Berdenyut', 2600], ['goyang', 'Bergoyang pelan', 5000], ['putar', 'Berputar', 24000], ['getar', 'Bergetar sesekali', 4500], ['kilau', 'Berkilau', 4200]];
export const TERUS_ADA = TERUS.map(([k]) => k);
export const PILIHAN_TERUS = [['', 'Tidak'], ...TERUS.map(([k, n]) => [k, n])];

const GULIR = [['paralaks', 'Bergerak lebih lambat'], ['paralaksCepat', 'Bergerak lebih cepat'], ['membesar', 'Membesar perlahan'], ['geserKiri', 'Bergeser ke kiri'], ['geserKanan', 'Bergeser ke kanan'], ['memutar', 'Berputar'], ['memudar', 'Memudar saat lewat']];
export const GULIR_ADA = GULIR.map(([k]) => k);
export const PILIHAN_GULIR = [['', 'Tidak'], ...GULIR];

/** @type {Record<string, [string, string]>} */
const KURVA = { halus: ['Halus', 'cubic-bezier(.2,.7,.3,1)'], tegas: ['Cepat lalu pelan', 'cubic-bezier(.16,1,.3,1)'], lembut: ['Lembut', 'cubic-bezier(.45,.05,.3,1)'], pegas: ['Memantul', 'cubic-bezier(.34,1.7,.5,1)'], rata: ['Rata', 'linear'] };
export const KURVA_ADA = Object.keys(KURVA);
export const PILIHAN_KURVA = Object.entries(KURVA).map(([k, [n]]) => [k === 'halus' ? '' : k, n]);

export const SOROT_ADA = ['naik', 'besar', 'bayang', 'redup', 'miring', 'zoom'];
export const LATAR_GERAK = [['', 'Diam'], ['zoom', 'Foto membesar pelan'], ['paralaks', 'Foto paralaks'], ['gradasi', 'Gradasi mengalir'], ['cahaya', 'Cahaya bergerak']];

const ada = (/** @type {unknown} */ v) => v !== '' && v != null;
const d3 = (/** @type {number} */ n) => String(Math.round(n * 1000) / 1000);
const asal = (/** @type {string} */ k) => MASUK.find((m) => m[0] === k)?.[2];

/** Keadaan awal animasi "Buat sendiri" @param {any} g */
const sendiri = (g) => ({ x: angka(g.dariX, -400, 400, 0), y: angka(g.dariY, -400, 400, 40), s: angka(g.dariSkala, 0, 300, 100) / 100, p: angka(g.dariPutar, -360, 360, 0), k: angka(g.dariKabur, 0, 40, 0), o: angka(g.dariPudar, 0, 100, 0) / 100 });

/** Boleh bergerak otomatis lewat pengaturan section? Pemisah dan ruang kosong tidak perlu. */
const DIAM = ['pemisah', 'jarak'];
/** Kolom yang punya kotak sendiri bergerak utuh, supaya isinya tidak muncul di atas kotak yang sudah diam. @param {any} k */
export const berkotak = (k) => !!(k.gaya?.latar || k.gaya?.garis || k.gaya?.bayang || k.gaya?.gambar);

/** Animasi yang diwariskan section ke satu isi (kolom berkotak atau elemen). @param {any} b @returns {any | null} */
export function warisan(b) {
	const g = b.gaya || {};
	return g.animasi ? { animasi: g.animasi, lama: g.lama, kurva: g.kurva, jeda: g.jeda, urut: true } : null;
}

/**
 * Kelas, gaya, dan penanda gerak untuk satu elemen atau kolom.
 * @param {any} gaya @param {{ jenis?: string, waris?: any }} [o]
 * @returns {{ kelas: string, gaya: string, urut?: number, ulangi?: '', huruf?: string }}
 */
export function gerak(gaya, { jenis = '', waris = null } = {}) {
	const g = gaya || {};
	const w = !g.animasi && waris && !DIAM.includes(jenis) ? waris : null;
	const m = w || g;
	// Tulisan bergradasi tidak bisa dipecah per kata (warnanya hilang selama bergerak)
	const teks = ANIMASI_TEKS.includes(m.animasi);
	const masuk = !teks ? m.animasi : ['judul', 'teks'].includes(jenis) && !(g.warna && g.warna2) ? m.animasi : 'naik';
	if (!masuk && !g.ulang && !g.gulir) return { kelas: '', gaya: '' };
	const c = [], kelas = ['lp-gk'];
	if (masuk) {
		const pecah = ANIMASI_TEKS.includes(masuk);
		kelas.push('lp-an', pecah ? 'lp-an-pecah' : masuk === 'tirai' || masuk === 'sapu' ? `lp-an-${masuk}` : 'lp-an-biasa');
		const a = pecah ? (masuk === 'kata' ? { y: 22 } : {}) : masuk === 'sendiri' ? sendiri(g) : asal(masuk);
		const kurva = KURVA[m.kurva] || (masuk === 'letup' ? KURVA.pegas : KURVA.halus);
		c.push(`--ad:${angka(m.lama, 100, 4000, pecah ? 600 : masuk === 'tirai' || masuk === 'sapu' ? 1000 : 750)}ms`, `--at:${w ? 0 : angka(g.tunda, 0, 5000, 0)}ms`, `--ak:${kurva[1]}`);
		c.push(`--ax:${a.x || 0}px`, `--ay:${a.y || 0}px`, `--as:${d3(a.s ?? 1)}`, `--ar:${a.p || 0}deg`, `--ao:${a.o ?? 0}`);
		if (a.k) { kelas[kelas.length - 1] = 'lp-an-kabur'; c.push(`--ab:${a.k}px`); }
		if (pecah) c.push(`--aj:${angka(g.jeda, 5, 600, JEDA[/** @type {'kata'} */ (masuk)])}ms`);
	}
	const kuat = angka(g.kuat, 10, 300, 100) / 100;
	if (g.ulang) { kelas.push(`lp-ul-${g.ulang}`); c.push(`--ul:${angka(g.lamaUlang, 500, 60000, TERUS.find((t) => t[0] === g.ulang)?.[2] ?? 4000)}ms`); }
	if (g.gulir) kelas.push(`lp-gl-${g.gulir}`);
	if (g.ulang || g.gulir) c.push(`--kt:${d3(kuat)}`);
	return {
		kelas: kelas.join(' '), gaya: c.join(';'),
		...(w ? { urut: angka(w.jeda, 0, 600, JEDA.urut) } : {}),
		...(masuk && g.ulangi ? { ulangi: /** @type {''} */ ('') } : {}),
		...(masuk && ANIMASI_TEKS.includes(masuk) ? { huruf: masuk } : {})
	};
}

// ── Pembersihan ─────────────────────────────────────────────────────────────

/** @type {[string, number, number][]} */
const ANGKA = [['tunda', 0, 5000], ['lama', 100, 4000], ['jeda', 0, 600], ['lamaUlang', 500, 60000], ['kuat', 10, 300], ['dariX', -400, 400], ['dariY', -400, 400], ['dariSkala', 0, 300], ['dariPutar', -360, 360], ['dariPudar', 0, 100], ['dariKabur', 0, 40]];
/** Kunci gerak yang sah saja. @param {any} g @param {boolean} [section] @returns {any} */
export function rapikanGerak(g, section = false) {
	/** @type {any} */
	const h = {};
	const pilih = (/** @type {string} */ k, /** @type {string[]} */ d) => { if (d.includes(g?.[k])) h[k] = g[k]; };
	pilih('animasi', section ? ANIMASI.filter((x) => x !== 'sendiri') : [...ANIMASI, ...ANIMASI_TEKS]);
	pilih('kurva', KURVA_ADA);
	for (const [k, a, b] of section ? ANGKA.filter(([k]) => k === 'lama' || k === 'jeda') : ANGKA) if (ada(g?.[k]) && Number.isFinite(Number(g[k]))) h[k] = angka(g[k], a, b, 0);
	if (section) { pilih('gerakLatar', LATAR_GERAK.map(([k]) => k).filter(Boolean)); return h; }
	pilih('ulang', TERUS_ADA); pilih('gulir', GULIR_ADA); pilih('sorot', SOROT_ADA);
	if (g?.ulangi === true) h.ulangi = true;
	return h;
}

// ── Gaya gerak sekali klik ──────────────────────────────────────────────────

const KUNCI = [...ANGKA.map(([k]) => k), 'animasi', 'kurva', 'ulang', 'gulir', 'ulangi', 'gerakLatar', 'sorot'];
export const GAYA_GERAK = [
	{ kunci: 'tenang', nama: 'Tenang', jelas: 'Isi memudar pelan. Cocok untuk jasa, klinik, dan sekolah.' },
	{ kunci: 'elegan', nama: 'Elegan', jelas: 'Judul naik dari balik garis, foto terbuka seperti tirai.' },
	{ kunci: 'sinematik', nama: 'Sinematik', jelas: 'Foto bergerak mengikuti guliran, judul muncul dari kabur.' },
	{ kunci: 'ceria', nama: 'Ceria', jelas: 'Memantul ringan, tombol utama berdenyut. Cocok untuk promo.' },
	{ kunci: '', nama: 'Tanpa animasi', jelas: 'Semua langsung tampil.' }
];
/**
 * Pasang satu gaya gerak ke seluruh halaman. Animasi lama diganti; menu, kaki halaman, dan popup dibiarkan diam.
 * @param {any} dok @param {string} nama
 */
export function terapkanGerak(dok, nama) {
	const buang = (/** @type {any} */ x) => { for (const k of KUNCI) delete x.gaya[k]; };
	/** @type {any} */
	const S = { tenang: { animasi: 'muncul', lama: 1000, jeda: 110 }, elegan: { animasi: 'naik', lama: 950, kurva: 'tegas', jeda: 110 }, sinematik: { animasi: 'naik', lama: 1200, kurva: 'tegas', jeda: 140 }, ceria: { animasi: 'naik', lama: 700, kurva: 'pegas', jeda: 80 } }[nama];
	let utama = false;
	dok.bagian.forEach((/** @type {any} */ b) => {
		buang(b);
		for (const k of b.kolom) { buang(k); k.isi.forEach(buang); }
		const isi = b.kolom.flatMap((/** @type {any} */ k) => k.isi);
		if (!S || b.peran || b.gaya.lengket || isi.some((/** @type {any} */ e) => e.jenis === 'menu') || b.nama === 'Kaki halaman') return;
		Object.assign(b.gaya, S);
		if (b.gaya.gambar && nama !== 'tenang') b.gaya.gerakLatar = nama === 'sinematik' ? 'paralaks' : 'zoom';
		for (const e of isi) {
			const h1 = e.jenis === 'judul' && e.data.tag === 'h1', h2 = e.jenis === 'judul' && e.data.tag === 'h2';
			if (nama === 'elegan') {
				if (h1 || h2) Object.assign(e.gaya, { animasi: 'topeng', lama: 900, kurva: 'tegas' });
				if (e.jenis === 'gambar') Object.assign(e.gaya, { animasi: 'tirai', lama: 1200, kurva: 'tegas' });
			}
			if (nama === 'sinematik') {
				if (h1) Object.assign(e.gaya, { animasi: 'kabur', lama: 1600, kurva: 'tegas' });
				if (e.jenis === 'gambar') Object.assign(e.gaya, { animasi: 'kecil', lama: 1400, kurva: 'tegas', gulir: 'paralaks', kuat: 60 });
			}
			if (nama === 'ceria') {
				if (h1) Object.assign(e.gaya, { animasi: 'kata', lama: 650, kurva: 'pegas' });
				if (e.jenis === 'gambar') Object.assign(e.gaya, { animasi: 'letup', lama: 800 });
				if (e.jenis === 'tombol' && !utama && !b.gaya.lengket && e.data.varian !== 'tautan') { utama = true; e.gaya.ulang = 'denyut'; }
			}
		}
		// Kartu bergerak utuh, jadi foto dan judul di dalamnya tidak perlu bergerak sendiri
		for (const k of b.kolom) if (berkotak(k)) { for (const e of k.isi) if (!e.gaya.ulang) buang(e); if (nama === 'ceria' || nama === 'elegan') k.gaya.sorot = 'naik'; }
	});
}

// ── Pemicu (ikut ditanam di halaman publik, jadi harus berdiri sendiri) ─────

/**
 * Jalankan animasi di dalam `r`. Mengembalikan fungsi untuk menghentikan dan memulihkan semuanya.
 * Tanpa `satu`, animasi menunggu elemennya terlihat; dengan `satu`, langsung dimainkan.
 * JANGAN memakai apa pun dari luar fungsi ini: isinya disalin ke halaman publik sebagai teks.
 * @param {HTMLElement} r @param {HTMLElement[]} [satu]
 */
export function pasangGerak(r, satu) {
	const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const jam = new Set();
	/** @type {Map<HTMLElement, () => void>} */
	const pulih = new Map();
	const angkaGaya = (/** @type {HTMLElement} */ el, /** @type {string} */ n) => parseFloat(el.style.getPropertyValue(n)) || 0;

	/** Bungkus tiap kata (dan huruf) selama animasi; setelah selesai tulisannya kembali seperti semula. */
	const pecah = (/** @type {HTMLElement} */ el) => {
		const t = /** @type {HTMLElement | null} */ (el.firstElementChild), cara = el.dataset.huruf || '';
		if (!t || pulih.has(el)) return;
		const huruf = cara === 'huruf' || cara === 'ketik', asli = t.innerHTML;
		if ((t.textContent || '').length > (huruf ? 220 : 700)) return;
		let i = 0;
		const satuan = (/** @type {string} */ isi, /** @type {string} */ kelas) => { const s = document.createElement('span'); s.className = kelas; s.style.setProperty('--i', String(i++)); s.textContent = isi; return s; };
		const jalan = (/** @type {Node} */ n) => [...n.childNodes].forEach((x) => {
			if (x.nodeType === 1) return jalan(x);
			if (x.nodeType !== 3 || !(x.textContent || '').trim()) return;
			const f = document.createDocumentFragment();
			(x.textContent || '').split(/(\s+)/).forEach((k) => {
				if (!k.trim()) return f.append(k);
				if (!huruf) return f.append(satuan(k, `lp-kt lp-kt-${cara}`));
				const kata = document.createElement('span'); kata.className = 'lp-kt-w';
				[...k].forEach((h) => kata.append(satuan(h, `lp-kt lp-kt-${cara}`)));
				f.append(kata);
			});
			/** @type {ChildNode} */ (x).replaceWith(f);
		});
		jalan(t);
		const balik = () => { t.innerHTML = asli; pulih.delete(el); };
		pulih.set(el, balik);
		const id = setTimeout(() => { jam.delete(id); pulih.get(el)?.(); }, angkaGaya(el, '--at') + i * angkaGaya(el, '--aj') + angkaGaya(el, '--ad') + 150);
		jam.add(id);
	};
	const main = (/** @type {HTMLElement} */ el, /** @type {number} */ urutan) => {
		if (el.dataset.urut) el.style.setProperty('--at', `${Math.min(900, urutan * Number(el.dataset.urut))}ms`);
		if (el.dataset.huruf && !tenang) pecah(el);
		el.classList.add('lp-tampak');
	};
	/** @type {IntersectionObserver | null} */
	let o = null;
	if (satu) { let i = 0; satu.forEach((el) => { if (el.classList.contains('lp-an')) main(el, el.dataset.urut ? i++ : 0); }); }
	else if ('IntersectionObserver' in window) {
		o = new IntersectionObserver((d) => {
			let i = 0;
			d.forEach((x) => {
				const el = /** @type {HTMLElement} */ (x.target), ulangi = el.dataset.ulangi !== undefined;
				if (x.isIntersecting) { main(el, el.dataset.urut ? i++ : 0); if (!ulangi) o?.unobserve(el); }
				else if (ulangi) { pulih.get(el)?.(); el.classList.remove('lp-tampak'); }
			});
		}, { rootMargin: '0px 0px -8% 0px' });
		r.querySelectorAll('.lp-an').forEach((el) => o?.observe(el));
		r.classList.add('lp-js');
	}
	return () => {
		o?.disconnect(); jam.forEach((id) => clearTimeout(id)); [...pulih.values()].forEach((f) => f());
		if (!satu) r.classList.remove('lp-js');
		(satu || [...r.querySelectorAll('.lp-an')]).forEach((el) => el.classList.remove('lp-tampak'));
	};
}
