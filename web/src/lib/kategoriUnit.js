/** Nama jenis usaha, pola kartu, dan urutan unit untuk daftar unit. Aman dipakai di browser. */
import { ALL_BUSINESS_CATEGORIES } from './businessCategories.js';

/** Kategori yang hanya ada di formulir "Daftarkan unit baru" @type {Record<string, string>} */
const NAMA = {
	...Object.fromEntries(ALL_BUSINESS_CATEGORIES.map((k) => [k.value, k.label])),
	FNB_RESTO: 'Restoran', FNB_COFFEE: 'Kedai kopi', FNB_FASTFOOD: 'Makanan cepat saji', FNB_CATERING: 'Katering', FNB_PRODUKSI: 'Produksi makanan',
	RETAIL_MINIMARKET: 'Toko kelontong', RETAIL_FASHION: 'Fashion', RETAIL_ELEKTRONIK: 'Elektronik', RETAIL_ATK: 'Alat tulis', RETAIL_KOSMETIK: 'Kosmetik', RETAIL_OTOMOTIF: 'Suku cadang', RETAIL_GROSIR: 'Grosir',
	HEALTH_CLINIC: 'Klinik', HEALTH_APOTEK: 'Apotek', JASA_HUKUM: 'Jasa hukum', JASA_AKUNTAN: 'Akuntan', JASA_KREATIF: 'Desain & kreatif', JASA_EO: 'Event organizer',
	LAYANAN_LAUNDRY: 'Laundry', LAYANAN_SALON: 'Salon', LAYANAN_CARWASH: 'Cuci kendaraan', LAYANAN_CLEANING: 'Jasa kebersihan', LAYANAN_BENGKEL: 'Bengkel',
	PROPERTI_AGEN: 'Agen properti', PROPERTI_KONTRAKTOR: 'Kontraktor', PROPERTI_INTERIOR: 'Desain interior', EDUKASI_SEKOLAH: 'Sekolah', EDUKASI_BIMBEL: 'Bimbingan belajar', EDUKASI_KURSUS: 'Kursus',
	TECH_SOFTWARE: 'Software house', TECH_AGENCY: 'Digital agency', TECH_SAAS: 'SaaS', FNB: 'Kuliner', RETAIL: 'Toko', JASA: 'Jasa', LAYANAN: 'Jasa', HEALTH: 'Kesehatan', TECH: 'Teknologi', EDUKASI: 'Pendidikan', PROPERTI: 'Properti', DEFAULT: '', CUSTOM: '', SAME_AS_PARENT: ''
};

/** Kategori isian bebas ditampilkan apa adanya. @param {string | null | undefined} kategori */
export const namaKategori = (kategori) => (kategori ? (NAMA[kategori] ?? kategori) : '');

/** Warna tinta kartu usaha: gelap dan tenang, tulisan putih terbaca di atas semuanya. */
export const WARNA_KARTU = ['#262033', '#1d3a34', '#1f2e4b', '#4a2431', '#43301f'];
/** Dua warna cahaya latar beranda, pasangan tiap warna kartu di atas (R G B) */
const CAHAYA = [['139 108 240', '84 132 250'], ['38 190 140', '56 176 214'], ['72 130 246', '92 196 240'], ['240 92 124', '246 150 110'], ['240 156 60', '244 196 92']];

/**
 * Pola garis kartu usaha, seperti ukiran pada uang kertas. Satu kurva tertutup yang nanti diputar berulang;
 * bentuknya ditentukan nomor unit, jadi tiap usaha punya pola sendiri yang tidak berubah.
 * @param {number} id
 */
export function polaKartu(id) {
	const kelopak = 3 + (id % 4), riak = kelopak * (2 + (Math.floor(id / 4) % 3)), dalam = 0.2 + (id % 5) * 0.035;
	const titik = Array.from({ length: 180 }, (_, i) => {
		const a = (i / 180) * Math.PI * 2, r = 76 * (1 - dalam + dalam * Math.cos(kelopak * a) + 0.07 * Math.cos(riak * a));
		return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
	});
	return { warna: WARNA_KARTU[id % WARNA_KARTU.length], cahaya: CAHAYA[id % CAHAYA.length], garis: `M${titik.join('L')}Z`, putar: Array.from({ length: 14 }, (_, i) => (i * 360) / kelopak / 14) };
}

/**
 * Cabang ditaruh tepat di bawah induknya, lengkap dengan nama induk.
 * @template {{ id: number, nama: string, cabangDari: number | null }} T
 * @param {T[]} units
 * @returns {(T & { induk: string })[]}
 */
export function urutkanUnit(units) {
	const nama = new Map(units.map((u) => [u.id, u.nama]));
	const punyaInduk = (/** @type {T} */ u) => u.cabangDari !== null && u.cabangDari !== u.id && nama.has(u.cabangDari);
	const hasil = units.filter((u) => !punyaInduk(u)).flatMap((u) => [u, ...units.filter((c) => punyaInduk(c) && c.cabangDari === u.id)]);
	// cabang dari cabang tetap ikut tampil
	const sisa = units.filter((u) => !hasil.includes(u));
	return [...hasil, ...sisa].map((u) => ({ ...u, induk: punyaInduk(u) ? String(nama.get(Number(u.cabangDari))) : '' }));
}
