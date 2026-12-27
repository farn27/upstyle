/** Nama, gambar, dan urutan unit usaha untuk daftar unit. Aman dipakai di browser. */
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

/** Gambar porselen di /beranda/*.webp. @param {string | null | undefined} kategori */
export function gambarKategori(kategori) {
	const k = (kategori || '').toUpperCase();
	if (/GROSIR|LOGISTIK|TRAVEL|OTOMOTIF|EKSPEDISI/.test(k)) return 'truk';
	if (/AKUNTAN|KONSULT/.test(k)) return 'kalkulator';
	if (/^FNB|KOPI|CAFE|KAFE|RESTO|WARUNG|MAKAN|KULINER/.test(k)) return 'kopi';
	if (/^RETAIL|TOKO|APOTEK|MANUFAKTUR|AGRI/.test(k)) return 'stok';
	return 'cabang';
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
