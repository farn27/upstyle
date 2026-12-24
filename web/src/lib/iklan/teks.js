/** Aturan teks iklan: batas panjang tiap tempat dan kata yang sering membuat iklan ditolak. Dipakai server dan halaman. */
export const TEMPAT_TEKS = /** @type {Record<string, { nama: string, judul: number, teks: number, deskripsi: number }>} */ ({
	meta: { nama: 'Facebook dan Instagram', judul: 40, teks: 300, deskripsi: 30 }, tiktok: { nama: 'TikTok', judul: 40, teks: 100, deskripsi: 0 }, google: { nama: 'Google', judul: 30, teks: 90, deskripsi: 0 }
});
export const TOMBOL = /** @type {Record<string, string>} */ ({ SHOP_NOW: 'Belanja Sekarang', ORDER_NOW: 'Pesan Sekarang', LEARN_MORE: 'Selengkapnya', GET_OFFER: 'Dapatkan Promo', CONTACT_US: 'Hubungi Kami', WHATSAPP_MESSAGE: 'Kirim WhatsApp' });
const WASPADA = /** @type {[RegExp, string][]} */ ([
	[/\b(menyembuhkan|sembuh total|obat (segala|semua)|anti ?kanker|menurunkan berat badan|turun \d+ ?kg|kurus dalam)\b/i, 'Klaim kesehatan atau berat badan sering ditolak platform dan harus punya izin BPOM.'],
	[/\b(100 ?% (aman|ampuh|berhasil)|dijamin (berhasil|untung|sembuh|laku)|pasti (untung|sembuh|berhasil))\b/i, 'Janji hasil yang pasti sering ditolak dan bisa dianggap menyesatkan.'],
	[/\b(no\.? ?1|nomor (satu|1)|terbaik (di|se)|paling (murah|enak|bagus|ampuh)|termurah)\b/i, 'Kata "paling" atau "nomor satu" harus bisa dibuktikan. Etika Pariwara Indonesia membatasinya.'],
	[/\b(kamu|anda) (gemuk|jelek|jerawatan|miskin|botak|gendut|kegemukan)\b|\b(badan|wajah|kulit)(mu| kamu| anda) (jelek|gemuk|kusam)\b/i, 'Meta menolak iklan yang menyinggung ciri pribadi pembaca.'],
	[/\b(gratis)\b/i, 'Pastikan barangnya memang gratis tanpa syarat tersembunyi.'],
	[/([A-Z]{4,}\s+){3,}|!{3,}/, 'Huruf besar semua atau tanda seru beruntun membuat iklan terlihat seperti penipuan.']
]);
/** @param {string} teks @returns {string[]} */
export const periksaTeks = (teks) => WASPADA.filter(([p]) => p.test(teks)).map(([, k]) => k);
/** Harga, persen, dan angka yang tidak pernah diberikan pemilik tidak boleh muncul di iklan. @param {string} teks @param {string} sumber */
export function angkaKarangan(teks, sumber) {
	const angka = (/** @type {string} */ s) => (s.match(/\d[\d.,]*/g) || []).map((x) => x.replace(/[.,]+$/, '').replace(/[.,](?=\d{3}\b)/g, ''));
	const ada = new Set(angka(sumber));
	for (const x of [...ada]) if (Number(x) >= 1000 && Number(x) % 1000 === 0) ada.add(String(Number(x) / 1000)); // 15000 boleh ditulis 15 ribu
	return angka(teks).filter((x) => !ada.has(x));
}
