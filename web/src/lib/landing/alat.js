/**
 * Alat bersama halaman landing page: dipakai halaman publik, editor, dan server.
 * Semua isi halaman ditulis pengguna, sedangkan halamannya tampil di domain yang sama dengan aplikasi, jadi
 * teks, tautan, dan warna selalu dibersihkan di sini sebelum menjadi HTML/CSS.
 */

/** Tautan yang boleh dipakai. Selain ini (javascript:, data:, …) dibuang. @param {unknown} u */
export function urlAman(u) {
	const s = String(u ?? '').trim().slice(0, 2000);
	if (!s) return '';
	// karakter kendali bisa menyamarkan skema ("java\nscript:")
	// eslint-disable-next-line no-control-regex
	if (/[\u0000-\u001f\u007f]/.test(s)) return '';
	if (/^(https?:\/\/|mailto:|tel:|#)/i.test(s)) return s;
	if (s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\')) return s;
	if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(s)) return `https://${s}`; // "tokoku.com/promo"
	return '';
}

/** Gambar hanya dari http(s) atau berkas situs sendiri. @param {unknown} u */
export function gambarAman(u) {
	const s = urlAman(u);
	return /^(https?:\/\/|\/)/i.test(s) ? s : '';
}

/** @param {string} s */
export const lolosHtml = (s) => s.replace(/&(?!(?:[a-z]+|#\d+);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** @param {string} s */
const lolosAtribut = (s) => s.replace(/&(?!(?:[a-z]+|#\d+);)/gi, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Teks berformat ringan. Hanya tebal, miring, garis bawah, coret, baris baru, dan tautan yang lolos; HTML
 * disusun ulang dari nol sehingga atribut lain (onclick, style, …) tidak mungkin terbawa.
 * @param {unknown} html
 */
export function bersihkanHtml(html) {
	const sumber = String(html ?? '').slice(0, 20000).replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '');
	/** @type {Record<string, string>} */
	const boleh = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', s: 's', strike: 's', a: 'a', span: 'span', font: 'span', mark: 'mark' };
	/** Tag yang sedang terbuka; `tulis` salah berarti tagnya dibuang tetapi penutupnya tetap harus dicocokkan. @type {{ tag: string, tulis: boolean }[]} */
	const buka = [];
	let hasil = '';
	let akhir = 0;
	const tutup = () => { const t = buka.pop(); if (t?.tulis) hasil += `</${t.tag}>`; };
	for (const m of sumber.matchAll(/<(\/?)([a-z][a-z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi)) {
		hasil += lolosHtml(sumber.slice(akhir, m.index));
		akhir = m.index + m[0].length;
		const nama = m[2].toLowerCase();
		if (nama === 'br') hasil += '<br>';
		else if ((nama === 'div' || nama === 'p' || nama === 'li') && !m[1] && hasil && !hasil.endsWith('<br>')) hasil += '<br>';
		const tag = boleh[nama];
		if (!tag) continue;
		if (m[1]) {
			const letak = buka.map((x) => x.tag).lastIndexOf(tag);
			if (letak === -1) continue;
			while (buka.length > letak) tutup();
			continue;
		}
		let isi = '';
		if (tag === 'a') {
			const h = m[3].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i);
			const url = urlAman((h?.[1] ?? h?.[2] ?? h?.[3] ?? '').replace(/&amp;/g, '&'));
			isi = url ? ` href="${lolosAtribut(url)}"` : '';
		} else if (tag === 'span') {
			const w = warnaTeks(m[3]);
			isi = w ? ` style="color:${w}"` : '';
		}
		const tulis = !['a', 'span'].includes(tag) || !!isi;
		if (tulis) hasil += `<${tag}${isi}>`;
		buka.push({ tag, tulis });
	}
	hasil += lolosHtml(sumber.slice(akhir));
	while (buka.length) tutup();
	return hasil.replace(/(<br>)+$/, '');
}
/** Warna dari <span style="color:…"> atau <font color="…">; hanya heksadesimal, rgb(), atau warna tema. @param {string} atribut */
function warnaTeks(atribut) {
	const v = atribut.match(/\bcolor\s*=\s*["']?(#[0-9a-f]{6})\b/i)?.[1] || atribut.match(/["';\s]color\s*:\s*(#[0-9a-f]{6}\b|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|var\(--lp-(?:utama|aksen|teks|latar|lembut)\))/i)?.[1] || '';
	const r = v.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
	return r ? `#${r.slice(1).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('')}` : v.toLowerCase();
}

/** Teks polos dari teks berformat, mis. untuk judul/deskripsi pencarian. @param {unknown} html */
export const teksPolos = (html) =>
	bersihkanHtml(html).replace(/<br>/g, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export const WARNA_TEMA = ['utama', 'aksen', 'teks', 'latar', 'lembut'];

/** Warna tema ("utama") atau heksadesimal. Lainnya dibuang. @param {unknown} v */
export function warnaAman(v) {
	const s = String(v ?? '').trim();
	return WARNA_TEMA.includes(s) || /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s) ? s : '';
}
/** @param {unknown} v */
export function cssWarna(v) {
	const s = warnaAman(v);
	return WARNA_TEMA.includes(s) ? `var(--lp-${s})` : s;
}

/** Hitam atau putih, mana yang lebih terbaca di atas warna ini. @param {string} hex */
export function warnaKontras(hex) {
	let h = String(hex || '').replace('#', '');
	if (h.length === 3) h = [...h].map((c) => c + c).join('');
	const [r, g, b] = [0, 2, 4].map((i) => {
		const c = (parseInt(h.slice(i, i + 2), 16) || 0) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	const terang = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	return 1.05 / (terang + 0.05) >= (terang + 0.05) / 0.05 ? '#ffffff' : '#14171a';
}

/** @type {Record<string, string>} nama font → bobot yang dimuat dari Google Fonts */
export const FONT = {
	Manrope: '400;500;700;800', 'Plus Jakarta Sans': '400;500;700;800', Inter: '400;500;700;800', Poppins: '400;500;700;800', 'DM Sans': '400;500;700;800', Outfit: '400;500;700;800', Sora: '400;500;700;800', Urbanist: '400;500;700;800', Figtree: '400;500;700;800',
	Montserrat: '400;500;700;800', Raleway: '400;500;700;800', Nunito: '400;600;700;800', Quicksand: '400;500;700', Rubik: '400;500;700;800', 'Work Sans': '400;500;700;800', 'Josefin Sans': '400;500;700', 'Space Grotesk': '400;500;700', 'Bricolage Grotesque': '400;500;700;800', Archivo: '400;500;700;800',
	Oswald: '400;500;700', 'League Spartan': '400;500;700;800', 'Bebas Neue': '400', Anton: '400', 'Archivo Black': '400',
	'Playfair Display': '400;500;700;800', Fraunces: '400;500;700;800', Lora: '400;500;700', 'Cormorant Garamond': '400;500;700', 'Libre Baskerville': '400;700', Merriweather: '400;700', Marcellus: '400', 'DM Serif Display': '400', 'Abril Fatface': '400',
	Caveat: '400;500;700', 'Dancing Script': '400;500;700', Pacifico: '400'
};
const SERIF = new Set(['Playfair Display', 'Fraunces', 'Lora', 'Cormorant Garamond', 'Libre Baskerville', 'Merriweather', 'Marcellus', 'DM Serif Display', 'Abril Fatface']);
const TULISAN = new Set(['Caveat', 'Dancing Script', 'Pacifico']);
/** @param {string} f */
export const cssFont = (f) => (FONT[f] ? `"${f}", ${SERIF.has(f) ? 'Georgia, serif' : TULISAN.has(f) ? 'cursive' : 'system-ui, sans-serif'}` : '"Manrope", system-ui, sans-serif');
/** @param {(string | undefined)[]} daftar */
export function urlFont(daftar) {
	const f = [...new Set(daftar)].filter((x) => x && FONT[x]);
	return f.length ? `https://fonts.googleapis.com/css2?${f.map((x) => `family=${String(x).replace(/ /g, '+')}:wght@${FONT[String(x)]}`).join('&')}&display=swap` : '';
}

/** Semua huruf yang dipakai satu halaman, termasuk yang diatur per elemen. @param {any} dok @returns {string[]} */
export const fontDipakai = (dok) => [...new Set([dok?.tema?.font, dok?.tema?.fontJudul, ...(dok?.bagian || []).flatMap((/** @type {any} */ b) => b.kolom.flatMap((/** @type {any} */ k) => k.isi.map((/** @type {any} */ e) => e.gaya?.font)))])].filter((x) => FONT[x]);

/** @param {any} tema */
export function cssTema(tema) {
	const t = tema || {};
	const utama = /^#/.test(warnaAman(t.utama)) ? t.utama : '#1d4d40';
	const aksen = /^#/.test(warnaAman(t.aksen)) ? t.aksen : utama;
	const w = (/** @type {unknown} */ v, /** @type {string} */ d) => (/^#/.test(warnaAman(v)) ? v : d);
	return [
		`--lp-utama:${utama}`, `--lp-di-utama:${warnaKontras(utama)}`, `--lp-aksen:${aksen}`, `--lp-di-aksen:${warnaKontras(aksen)}`,
		`--lp-teks:${w(t.teks, '#1b1f1d')}`, `--lp-latar:${w(t.latar, '#ffffff')}`, `--lp-lembut:${w(t.lembut, '#f4f5f2')}`,
		`--lp-font:${cssFont(t.font)}`, `--lp-font-judul:${cssFont(t.fontJudul || t.font)}`, `--lp-sudut:${angka(t.sudut, 0, 40, 10)}px`,
		// Huruf yang hanya punya kapital terlihat renggang dengan jarak baris biasa
		...((t.fontJudul || t.font) === 'Bebas Neue' ? ['--lp-rapat:.96'] : [])
	].join(';');
}

/** @param {unknown} v @param {number} min @param {number} maks @param {number} bawaan */
export function angka(v, min, maks, bawaan) {
	if (v === '' || v == null) return bawaan;
	const n = Number(v);
	return Number.isFinite(n) ? Math.min(maks, Math.max(min, n)) : bawaan;
}

const BAYANG = ['', '0 1px 3px rgb(0 0 0/.08)', '0 8px 24px rgb(0 0 0/.09)', '0 20px 50px rgb(0 0 0/.16)'];
/** Bentuk potongan foto */
/** @type {Record<string, string>} */
const BENTUK = { lingkar: 'border-radius:50%;aspect-ratio:1;object-fit:cover', gumpal: 'border-radius:58% 42% 38% 62%/48% 56% 44% 52%', kubah: 'border-radius:999px 999px 0 0', daun: 'border-radius:0 32% 0 32%', miring: 'clip-path:polygon(9% 0,100% 0,91% 100%,0 100%)' };
/** Warna latar polos atau gradasi. @param {any} g */
const latar = (g) => (!cssWarna(g.latar) ? '' : cssWarna(g.latar2) ? `background:linear-gradient(${angka(g.arah, 0, 360, 135)}deg,${cssWarna(g.latar)},${cssWarna(g.latar2)})` : `background-color:${cssWarna(g.latar)}`);

/**
 * Gaya satu elemen/kolom → CSS. Ukuran di HP dihitung otomatis bila tidak diatur. Nilai khusus HP ("padXHp") menjadi
 * variabel --h-… yang baru dipakai halaman.css saat wadahnya sempit.
 * @param {any} gaya
 */
export function cssGaya(gaya) {
	const g = gaya || {};
	const c = [];
	const ada = (/** @type {unknown} */ v) => v !== '' && v != null;
	const px = (/** @type {string} */ nama, /** @type {string} */ kunci, /** @type {number} */ min, /** @type {number} */ maks, /** @type {string} */ hp = '') => {
		if (ada(g[kunci])) c.push(`${nama}:${angka(g[kunci], min, maks, 0)}px`);
		if (hp && ada(g[`${kunci}Hp`])) c.push(`--h-${hp}:${angka(g[`${kunci}Hp`], min, maks, 0)}px`);
	};
	if (g.ukuran || g.ukuranHp) {
		const u = angka(g.ukuran, 8, 200, 16);
		if (g.ukuran) c.push(`--u:${u}px`);
		c.push(`--uh:${g.ukuranHp ? angka(g.ukuranHp, 8, 140, 16) : u > 26 ? Math.max(25, Math.round(u * 0.64)) : u}px`);
	}
	if (FONT[g.font]) c.push(`--lp-font-judul:${cssFont(g.font)}`, `font-family:${cssFont(g.font)}`);
	if (g.tebal) c.push(`font-weight:${angka(g.tebal, 300, 900, 400)}`);
	if (g.besar === true) c.push('text-transform:uppercase');
	if (cssWarna(g.warna)) c.push(`color:${cssWarna(g.warna)}`);
	if (['latar', 'lembut', '#ffffff'].includes(g.latar)) c.push('--lp-sorot:var(--lp-utama)');
	if (cssWarna(g.warna) && cssWarna(g.warna2)) c.push(`--gt:linear-gradient(100deg,${cssWarna(g.warna)},${cssWarna(g.warna2)})`);
	if (latar(g)) c.push(latar(g));
	if (['left', 'center', 'right'].includes(g.rata)) c.push(`--r:${g.rata}`);
	if (['left', 'center', 'right'].includes(g.rataHp)) c.push(`--rh:${g.rataHp}`);
	px('padding-block', 'padY', 0, 300, 'py');
	px('padding-inline', 'padX', 0, 300, 'px');
	px('margin-top', 'marAtas', -300, 300, 'mt');
	px('margin-bottom', 'marBawah', -300, 300, 'mb');
	px('border-radius', 'sudut', 0, 999);
	px('min-height', 'tinggi', 0, 1200, 'th');
	px('gap', 'jarak', 0, 160, 'gp');
	if (g.lebar) px('max-width', 'lebar', 20, 1600);
	if (g.lebarHp) c.push(`--h-lb:${angka(g.lebarHp, 20, 1600, 400)}px`);
	if (ada(g.geserX) || ada(g.geserY)) c.push(`--gx:${angka(g.geserX, -900, 900, 0)}px`, `--gy:${angka(g.geserY, -900, 900, 0)}px`);
	if (ada(g.geserXHp) || ada(g.geserYHp)) c.push(`--gxh:${angka(g.geserXHp, -400, 400, 0)}px`, `--gyh:${angka(g.geserYHp, -900, 900, 0)}px`);
	if (Number(g.putar)) c.push(`--pt:${angka(g.putar, -180, 180, 0)}deg`);
	if (ada(g.transparan)) c.push(`--op:${angka(g.transparan, 0, 100, 100) / 100}`);
	if (ada(g.lapis)) c.push(`position:relative;z-index:${angka(g.lapis, 0, 15, 0)}`);
	if (Number(g.garis) > 0) c.push(`border:${angka(g.garis, 1, 12, 1)}px solid ${cssWarna(g.warnaGaris) || 'rgb(0 0 0/.12)'}`);
	if (Number(g.bayang) > 0) c.push(`box-shadow:${BAYANG[angka(Math.round(g.bayang), 0, 3, 0)]}`);
	if (g.spasi) c.push(`line-height:${angka(g.spasi, 0.8, 3, 1.5)}`);
	// Sebanding dengan ukurannya, supaya judul besar yang dirapatkan tidak menumpuk saat mengecil di HP
	if (ada(g.huruf)) c.push(`letter-spacing:${g.ukuran ? `${(angka(g.huruf, -8, 24, 0) / angka(g.ukuran, 8, 200, 16)).toFixed(3)}em` : `${angka(g.huruf, -8, 24, 0)}px`}`);
	if (Number(g.tunda) > 0) c.push(`transition-delay:${angka(g.tunda, 0, 2000, 0)}ms`);
	return c.join(';');
}

/** Olah foto (terang, kontras, bentuk, titik fokus) → CSS. @param {any} gaya */
export function cssFoto(gaya) {
	const g = gaya || {};
	const f = [['cerah', 'brightness', 100], ['kontras', 'contrast', 100], ['jenuh', 'saturate', 100], ['abu', 'grayscale', 0], ['hangat', 'sepia', 0]]
		.filter(([k, , d]) => g[k] != null && g[k] !== '' && Number(g[k]) !== d).map(([k, n, d]) => `${n}(${angka(g[k], 0, 200, Number(d))}%)`);
	if (Number(g.kabur) > 0) f.push(`blur(${angka(g.kabur, 0, 20, 0)}px)`);
	return [f.length && `filter:${f.join(' ')}`, BENTUK[g.bentuk], (g.fokusX != null || g.fokusY != null) && `object-position:${angka(g.fokusX, 0, 100, 50)}% ${angka(g.fokusY, 0, 100, 50)}%`].filter(Boolean).join(';');
}

/** Latar section → CSS. @param {any} gaya */
export function cssBagian(gaya) {
	const g = gaya || {};
	const c = [];
	const ada = (/** @type {unknown} */ v) => v !== '' && v != null;
	if (latar(g)) c.push(latar(g));
	if (cssWarna(g.teks)) c.push(`color:${cssWarna(g.teks)}`);
	// Di section berwarna, ikon dan label ikut warna teks; warna utama di atas warna utama tidak kelihatan
	if (cssWarna(g.teks) && g.teks !== 'teks') c.push('--lp-sorot:currentColor');
	c.push(`--pa:${angka(g.padAtas, 0, 400, 80)}px`, `--pb:${angka(g.padBawah, 0, 400, 80)}px`);
	if (ada(g.padAtasHp)) c.push(`--pah:${angka(g.padAtasHp, 0, 400, 50)}px`);
	if (ada(g.padBawahHp)) c.push(`--pbh:${angka(g.padBawahHp, 0, 400, 50)}px`);
	if (Number(g.tinggi) > 0) c.push(`min-height:${angka(g.tinggi, 0, 1400, 0)}px`);
	if (ada(g.tinggiHp)) c.push(`--h-th:${angka(g.tinggiHp, 0, 1400, 0)}px`);
	if (Number(g.sudut) > 0) c.push(`border-radius:${angka(g.sudut, 0, 120, 0)}px`);
	if (Number(g.tepi) > 0) c.push(`margin:${angka(g.tepi, 0, 80, 0)}px`);
	return c.join(';');
}
/** Lapisan di atas foto latar supaya tulisan terbaca. @param {any} g */
export function cssLapisan(g) {
	const kuat = angka(g?.gelap, 0, 100, 0);
	if (!kuat) return '';
	const w = cssWarna(g.gelapWarna) || '#000000';
	const arah = { bawah: 'to top', kiri: 'to right', kanan: 'to left' }[/** @type {'bawah'} */ (g.gelapArah)];
	return `--lw:${w};background:${arah ? `linear-gradient(${arah},${w} 8%,transparent 88%)` : w};opacity:${kuat / 100}`;
}
/** Bentuk pembatas antarsection, kotak 1200×100, digambar untuk tepi bawah. @type {Record<string, string>} */
export const PEMBATAS = {
	gelombang: 'M0 60C200 110 400 10 600 45s400 65 600 5v50H0z', lengkung: 'M0 100C300 0 900 0 1200 100z', cekung: 'M0 0c300 110 900 110 1200 0v100H0z', miring: 'M0 100 1200 0v100z', segitiga: 'M0 100 600 10l600 90z',
	gerigi: `M0 100${Array.from({ length: 24 }, (_, i) => `L${i * 50 + 25} 40L${i * 50 + 50} 100`).join('')}z`, awan: 'M0 100V70c60-50 140-50 200-5 50-60 170-60 220 0 60-50 150-45 200 5 50-65 190-65 240 0 50-40 140-40 180 5 40-30 110-35 160-5v30z'
};

/** 0812-xxx / +62812 / 62812 → 62812… @param {unknown} v */
export function nomorWa(v) {
	const d = String(v ?? '').replace(/\D/g, '');
	if (d.length < 8) return '';
	return d.startsWith('0') ? `62${d.slice(1)}` : d.startsWith('8') ? `62${d}` : d;
}
/** @param {unknown} nomor @param {unknown} [pesan] */
export function urlWa(nomor, pesan) {
	const n = nomorWa(nomor);
	return n ? `https://wa.me/${n}${pesan ? `?text=${encodeURIComponent(String(pesan))}` : ''}` : '';
}

/**
 * Tujuan tombol. @param {any} aksi @param {{ wa?: any, toko?: string | null }} k
 */
export function hrefAksi(aksi, k) {
	const a = aksi || {};
	const v = String(a.nilai ?? '').trim();
	if (a.jenis === 'wa') return urlWa(v || k.wa?.nomor, a.pesan || k.wa?.pesan);
	if (a.jenis === 'telepon') return v ? `tel:${v.replace(/[^\d+]/g, '')}` : '';
	if (a.jenis === 'email') return v ? urlAman(`mailto:${v}`) : '';
	if (a.jenis === 'toko') return k.toko ? `/store/${encodeURIComponent(k.toko)}` : '';
	if (a.jenis === 'jangkar') return `#${v.replace(/^#/, '').replace(/[^\w-]/g, '')}`;
	return urlAman(v);
}

/** @param {unknown} url @returns {{ jenis: 'youtube' | 'vimeo' | 'berkas', src: string, sampul: string } | null} */
export function video(url) {
	const s = gambarAman(url);
	const yt = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
	if (yt) return { jenis: 'youtube', src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0`, sampul: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg` };
	const vm = s.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
	if (vm) return { jenis: 'vimeo', src: `https://player.vimeo.com/video/${vm[1]}?autoplay=1`, sampul: '' };
	return /\.(mp4|webm)(\?|$)/i.test(s) ? { jenis: 'berkas', src: s, sampul: '' } : null;
}

/** @param {unknown} n */
export const rupiah = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');

/** ID pelacak iklan; format lain dibuang karena masuk ke alamat skrip. @param {any} l */
export function lacakAman(l) {
	const cocok = (/** @type {unknown} */ v, /** @type {RegExp} */ p) => (p.test(String(v ?? '').trim()) ? String(v).trim() : '');
	return { meta: cocok(l?.meta, /^\d{5,20}$/), google: cocok(l?.google, /^(G|AW|GT)-[A-Z0-9]{4,20}(\/[\w-]{4,40})?$/i), tiktok: cocok(l?.tiktok, /^[A-Z0-9]{10,30}$/i) };
}
