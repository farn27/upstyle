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
	const boleh = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', s: 's', strike: 's', a: 'a' };
	/** @type {string[]} */
	const buka = [];
	let hasil = '';
	let akhir = 0;
	for (const m of sumber.matchAll(/<(\/?)([a-z][a-z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi)) {
		hasil += lolosHtml(sumber.slice(akhir, m.index));
		akhir = m.index + m[0].length;
		const nama = m[2].toLowerCase();
		if (nama === 'br') hasil += '<br>';
		else if ((nama === 'div' || nama === 'p' || nama === 'li') && !m[1] && hasil && !hasil.endsWith('<br>')) hasil += '<br>';
		const tag = boleh[nama];
		if (!tag) continue;
		if (m[1]) {
			const letak = buka.lastIndexOf(tag);
			if (letak === -1) continue;
			while (buka.length > letak) hasil += `</${buka.pop()}>`;
		} else if (tag === 'a') {
			const h = m[3].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i);
			const url = urlAman((h?.[1] ?? h?.[2] ?? h?.[3] ?? '').replace(/&amp;/g, '&'));
			if (!url) continue;
			hasil += `<a href="${lolosAtribut(url)}">`;
			buka.push('a');
		} else {
			hasil += `<${tag}>`;
			buka.push(tag);
		}
	}
	hasil += lolosHtml(sumber.slice(akhir));
	while (buka.length) hasil += `</${buka.pop()}>`;
	return hasil.replace(/(<br>)+$/, '');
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
	Manrope: '400;500;700;800', 'Plus Jakarta Sans': '400;500;700;800', Inter: '400;500;700;800', Poppins: '400;500;700;800', 'DM Sans': '400;500;700',
	Montserrat: '400;500;700;800', Raleway: '400;500;700;800', Nunito: '400;600;700;800', 'Space Grotesk': '400;500;700', Oswald: '400;500;700', 'Bebas Neue': '400',
	'Playfair Display': '400;500;700;800', Lora: '400;500;700', 'Cormorant Garamond': '400;500;700', 'Libre Baskerville': '400;700'
};
const SERIF = new Set(['Playfair Display', 'Lora', 'Cormorant Garamond', 'Libre Baskerville']);
/** @param {string} f */
export const cssFont = (f) => (FONT[f] ? `"${f}", ${SERIF.has(f) ? 'Georgia, serif' : 'system-ui, sans-serif'}` : '"Manrope", system-ui, sans-serif');
/** @param {(string | undefined)[]} daftar */
export function urlFont(daftar) {
	const f = [...new Set(daftar)].filter((x) => x && FONT[x]);
	return f.length ? `https://fonts.googleapis.com/css2?${f.map((x) => `family=${String(x).replace(/ /g, '+')}:wght@${FONT[String(x)]}`).join('&')}&display=swap` : '';
}

/** @param {any} tema */
export function cssTema(tema) {
	const t = tema || {};
	const utama = /^#/.test(warnaAman(t.utama)) ? t.utama : '#1d4d40';
	const aksen = /^#/.test(warnaAman(t.aksen)) ? t.aksen : utama;
	const w = (/** @type {unknown} */ v, /** @type {string} */ d) => (/^#/.test(warnaAman(v)) ? v : d);
	return [
		`--lp-utama:${utama}`, `--lp-di-utama:${warnaKontras(utama)}`, `--lp-aksen:${aksen}`, `--lp-di-aksen:${warnaKontras(aksen)}`,
		`--lp-teks:${w(t.teks, '#1b1f1d')}`, `--lp-latar:${w(t.latar, '#ffffff')}`, `--lp-lembut:${w(t.lembut, '#f4f5f2')}`,
		`--lp-font:${cssFont(t.font)}`, `--lp-font-judul:${cssFont(t.fontJudul || t.font)}`, `--lp-sudut:${angka(t.sudut, 0, 40, 10)}px`
	].join(';');
}

/** @param {unknown} v @param {number} min @param {number} maks @param {number} bawaan */
export function angka(v, min, maks, bawaan) {
	if (v === '' || v == null) return bawaan;
	const n = Number(v);
	return Number.isFinite(n) ? Math.min(maks, Math.max(min, n)) : bawaan;
}

const BAYANG = ['', '0 1px 3px rgb(0 0 0/.08)', '0 8px 24px rgb(0 0 0/.09)', '0 20px 50px rgb(0 0 0/.16)'];

/** Gaya satu elemen/kolom → CSS. Ukuran di HP dihitung otomatis bila tidak diatur. @param {any} gaya */
export function cssGaya(gaya) {
	const g = gaya || {};
	const c = [];
	const px = (/** @type {string} */ nama, /** @type {unknown} */ v, /** @type {number} */ min, /** @type {number} */ maks) => {
		if (v !== '' && v != null) c.push(`${nama}:${angka(v, min, maks, 0)}px`);
	};
	if (g.ukuran) {
		const u = angka(g.ukuran, 8, 160, 16);
		c.push(`--u:${u}px`, `--uh:${g.ukuranHp ? angka(g.ukuranHp, 8, 120, 16) : u > 26 ? Math.max(25, Math.round(u * 0.64)) : u}px`);
	}
	if (g.tebal) c.push(`font-weight:${angka(g.tebal, 300, 900, 400)}`);
	if (cssWarna(g.warna)) c.push(`color:${cssWarna(g.warna)}`);
	if (cssWarna(g.latar)) c.push(`background-color:${cssWarna(g.latar)}`);
	if (['left', 'center', 'right'].includes(g.rata)) c.push(`--r:${g.rata}`);
	if (['left', 'center', 'right'].includes(g.rataHp)) c.push(`--rh:${g.rataHp}`);
	px('padding-block', g.padY, 0, 200);
	px('padding-inline', g.padX, 0, 200);
	px('margin-top', g.marAtas, -100, 200);
	px('margin-bottom', g.marBawah, -100, 200);
	px('border-radius', g.sudut, 0, 999);
	px('max-width', g.lebar || null, 40, 1600);
	if (Number(g.garis) > 0) c.push(`border:${angka(g.garis, 1, 12, 1)}px solid ${cssWarna(g.warnaGaris) || 'rgb(0 0 0/.12)'}`);
	if (Number(g.bayang) > 0) c.push(`box-shadow:${BAYANG[angka(Math.round(g.bayang), 0, 3, 0)]}`);
	if (g.spasi) c.push(`line-height:${angka(g.spasi, 0.8, 3, 1.5)}`);
	if (g.huruf !== '' && g.huruf != null) c.push(`letter-spacing:${angka(g.huruf, -5, 20, 0)}px`);
	return c.join(';');
}

/** Latar section → CSS. @param {any} gaya */
export function cssBagian(gaya) {
	const g = gaya || {};
	const c = [];
	if (cssWarna(g.latar)) c.push(cssWarna(g.latar2) ? `background:linear-gradient(${angka(g.arah, 0, 360, 135)}deg,${cssWarna(g.latar)},${cssWarna(g.latar2)})` : `background-color:${cssWarna(g.latar)}`);
	if (cssWarna(g.teks)) c.push(`color:${cssWarna(g.teks)}`);
	c.push(`--pa:${angka(g.padAtas, 0, 300, 80)}px`, `--pb:${angka(g.padBawah, 0, 300, 80)}px`);
	if (Number(g.tinggi) > 0) c.push(`min-height:${angka(g.tinggi, 0, 1200, 0)}px`);
	return c.join(';');
}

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
