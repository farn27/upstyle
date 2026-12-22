/**
 * Asal kunjungan landing page: dari mana pengunjung datang, dan apakah lewat iklan. Dipakai server dan editor.
 * Semua nilai di sini berasal dari alamat yang bisa ditulis siapa saja, jadi selalu dirapikan sebelum disimpan.
 */

/** @type {Record<string, string>} */
export const SUMBER = {
	facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', google: 'Google', youtube: 'YouTube', whatsapp: 'WhatsApp', shopee: 'Shopee', tokopedia: 'Tokopedia', x: 'X (Twitter)', threads: 'Threads',
	telegram: 'Telegram', linkedin: 'LinkedIn', pinterest: 'Pinterest', bing: 'Bing', email: 'Email', brosur: 'Brosur / QR', influencer: 'Influencer', langsung: 'Langsung'
};
/** @type {Record<string, string>} */
export const MEDIA = { iklan: 'Iklan', sosial: 'Media sosial', pencarian: 'Pencarian', chat: 'Chat', email: 'Email', cetak: 'Cetak', rujukan: 'Situs lain', langsung: 'Langsung', lain: 'Lainnya' };
/** Pilihan di pembuat tautan iklan: [sumber, media, nama] */
export const TEMPAT_IKLAN = [
	['facebook', 'iklan', 'Iklan Facebook'], ['instagram', 'iklan', 'Iklan Instagram'], ['tiktok', 'iklan', 'Iklan TikTok'], ['google', 'iklan', 'Iklan Google'], ['youtube', 'iklan', 'Iklan YouTube'], ['shopee', 'iklan', 'Iklan Shopee'], ['tokopedia', 'iklan', 'Iklan Tokopedia'],
	['influencer', 'iklan', 'Influencer berbayar'], ['instagram', 'sosial', 'Bio atau story Instagram'], ['tiktok', 'sosial', 'Bio TikTok'], ['facebook', 'sosial', 'Postingan Facebook'], ['whatsapp', 'chat', 'Broadcast atau status WhatsApp'], ['email', 'email', 'Email'], ['brosur', 'cetak', 'Brosur atau kode QR']
];
/** Tempat yang biaya iklannya bisa dicatat */
export const SUMBER_BIAYA = [...new Set(TEMPAT_IKLAN.filter(([, m]) => m === 'iklan').map(([s]) => s))];

const NAMA_LAIN = /** @type {Record<string, string>} */ ({ fb: 'facebook', meta: 'facebook', 'facebook-ads': 'facebook', 'meta-ads': 'facebook', ig: 'instagram', 'instagram-ads': 'instagram', tt: 'tiktok', 'tiktok-ads': 'tiktok', 'google-ads': 'google', adwords: 'google', yt: 'youtube', wa: 'whatsapp', twitter: 'x', newsletter: 'email' });
const PERUJUK = /** @type {[RegExp, string, string][]} */ ([
	[/(^|\.)(facebook\.(com|katana|lite)|fb\.com|fb\.me|messenger\.com)$/, 'facebook', 'sosial'], [/(^|\.)instagram\.(com|android)$/, 'instagram', 'sosial'], [/(^|\.)tiktok\.com$/, 'tiktok', 'sosial'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube', 'sosial'],
	[/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'x', 'sosial'], [/(^|\.)threads\.(net|com)$/, 'threads', 'sosial'], [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin', 'sosial'], [/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, 'pinterest', 'sosial'],
	[/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp', 'chat'], [/(^|\.)(telegram\.org|t\.me)$/, 'telegram', 'chat'], [/(^|\.)google\.([a-z]{2,3}(\.[a-z]{2})?|android\.googlequicksearchbox)$/, 'google', 'pencarian'], [/(^|\.)bing\.com$/, 'bing', 'pencarian'], [/(^|\.)(duckduckgo\.com|yahoo\.com|yandex\.[a-z]+)$/, '', 'pencarian']
]);

/** Kunci kampanye: huruf kecil, spasi jadi tanda hubung, tanpa tanda baca. "Promo Lebaran!" = "promo-lebaran". @param {unknown} v @param {number} [maks] */
export const rapiKunci = (v, maks = 80) => String(v ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\s_.|-]+/gu, ' ').trim().replace(/[\s_]+/g, '-').replace(/-{2,}/g, '-').slice(0, maks).replace(/^-|-$/g, '');

/** @param {string} m @returns {string} */
const mediaDari = (m) => (!m ? '' : /^(iklan|ads?|cpc|ppc|cpm|cpv|paid.*|berbayar|display|retargeting|boost.*)$/.test(m) ? 'iklan' : /^(sosial|social.*|bio|story|reels?|post(ingan)?|organic.*)$/.test(m) ? 'sosial' : /^(chat|broadcast|status|wa)$/.test(m) ? 'chat' : /^(e-?mail|newsletter)$/.test(m) ? 'email' : /^(cetak|qr|brosur|offline|print)$/.test(m) ? 'cetak' : 'lain');

/** Nama situs dari alamat perujuk; hanya hostnya yang dipakai, sisanya dibuang. @param {unknown} v */
export function hostPerujuk(v) {
	const s = String(v ?? '').trim().toLowerCase().slice(0, 200);
	const h = s.match(/^(?:[a-z-]+:\/\/)?([a-z0-9.-]+)/)?.[1]?.replace(/^www\./, '') || '';
	return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) ? h.slice(0, 80) : '';
}

/**
 * Parameter alamat dan perujuk → asal yang seragam.
 * Penanda klik Facebook (fbclid) juga ada di postingan biasa, jadi sendirian tidak dianggap iklan.
 * @param {{ s?: unknown, m?: unknown, k?: unknown, n?: unknown, i?: unknown, r?: unknown }} a s=utm_source m=utm_medium k=utm_campaign n=utm_content i=penanda klik (fb|gg|tt) r=perujuk
 * @param {string} [situsSendiri] host situs ini; pindah antarhalaman sendiri bukan rujukan
 */
export function asalKunjungan(a, situsSendiri = '') {
	const s0 = rapiKunci(a?.s, 40), sumberUtm = NAMA_LAIN[s0] || s0, mediaUtm = mediaDari(rapiKunci(a?.m, 40));
	const kampanye = rapiKunci(a?.k), konten = rapiKunci(a?.n);
	let host = hostPerujuk(a?.r);
	if (host && host === hostPerujuk(situsSendiri)) host = '';
	const r = PERUJUK.find(([p]) => p.test(host));
	if (sumberUtm) return { sumber: sumberUtm, media: mediaUtm || (r && r[1] === sumberUtm ? r[2] : kampanye ? 'iklan' : 'lain'), kampanye, konten, perujuk: host };
	if (a?.i === 'gg') return { sumber: 'google', media: 'iklan', kampanye, konten, perujuk: host };
	if (a?.i === 'tt') return { sumber: 'tiktok', media: 'iklan', kampanye, konten, perujuk: host };
	if (a?.i === 'fb') return { sumber: r?.[1] === 'instagram' ? 'instagram' : 'facebook', media: mediaUtm || 'sosial', kampanye, konten, perujuk: host };
	if (r) return { sumber: r[1] || host, media: r[2], kampanye, konten, perujuk: host };
	if (host) return { sumber: host.slice(0, 40), media: 'rujukan', kampanye, konten, perujuk: host };
	return { sumber: 'langsung', media: 'langsung', kampanye, konten, perujuk: '' };
}
/** @param {string} s */
export const namaSumber = (s) => SUMBER[s] || (s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Tidak diketahui');

/** Tautan halaman dengan penanda iklan. @param {string} alamat @param {{ sumber: string, media: string, kampanye?: string, konten?: string }} t */
export function tautanIklan(alamat, t) {
	const u = new URL(alamat);
	u.searchParams.set('utm_source', t.sumber); u.searchParams.set('utm_medium', t.media);
	if (t.kampanye) u.searchParams.set('utm_campaign', t.kampanye);
	if (t.konten) u.searchParams.set('utm_content', t.konten);
	return u.href;
}

/** Huruf tanpa yang mirip (0/O, 1/I/L), supaya kode WhatsApp mudah dibaca dan diketik ulang. */
export const HURUF_KUNCI = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const POLA_KUNCI = /^[2-9A-HJKMNP-Z]{20}$/;
/** Kode pendek di pesan WhatsApp = enam huruf pertama kunci kunjungan. @param {unknown} v */
export const rapiKode = (v) => { const s = String(v ?? '').toUpperCase().replace(/^.*KODE\s*:?/s, '').replace(/[^0-9A-Z]/g, '').slice(0, 6); return /^[2-9A-HJKMNP-Z]{6}$/.test(s) ? s : ''; };

/**
 * Isi sel CSV. Nama kampanye ditulis pengunjung, jadi awalan rumus dimatikan supaya tidak dijalankan Excel.
 * @param {unknown} v
 */
export function selCsv(v) {
	if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v * 100) / 100) : '';
	let s = String(v ?? '');
	if (/^[\s]*[=+\-@\t\r]/.test(s)) s = `'${s}`;
	return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** @param {unknown[][]} baris */
export const keCsv = (baris) => '\ufeff' + baris.map((b) => b.map(selCsv).join(',')).join('\r\n');
