/**
 * Hitungan Pusat Iklan. Murni: tanpa database dan tanpa jaringan, dipakai server, halaman, dan autopilot.
 * Laba iklan = omzet pesanan lunas − modal barang − biaya iklan. Omzet versi platform iklan TIDAK dipakai untuk memutuskan apa pun.
 */
import { bagi } from '../landing/analisis/hitung.js';

export const PLATFORM = /** @type {const} */ ({
	meta: { nama: 'Meta', rinci: 'Facebook dan Instagram', sumber: ['facebook', 'instagram'] },
	tiktok: { nama: 'TikTok', rinci: 'TikTok Ads', sumber: ['tiktok'] },
	google: { nama: 'Google', rinci: 'Google Ads dan YouTube', sumber: ['google', 'youtube'] }
});
/** @typedef {keyof typeof PLATFORM} KunciPlatform */
/** @param {string} sumber @returns {KunciPlatform | null} */
export const platformDari = (sumber) => /** @type {any} */ (Object.entries(PLATFORM).find(([, p]) => /** @type {readonly string[]} */ (p.sumber).includes(sumber))?.[0] ?? null);

/** P(X ≤ k) untuk Poisson(λ), stabil sampai λ besar. @param {number} k @param {number} l */
export function poissonKum(k, l) {
	if (l <= 0) return 1;
	if (k < 0) return 0;
	if (l > 500) return normalKum((k + 0.5 - l) / Math.sqrt(l));
	let suku = Math.exp(-l), jml = suku;
	for (let i = 1; i <= k; i++) { suku *= l / i; jml += suku; }
	return Math.min(1, jml);
}
/** Peluang kumulatif normal baku (Abramowitz-Stegun 26.2.17). @param {number} z */
export function normalKum(z) {
	const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989422804 * Math.exp((-z * z) / 2);
	const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
	return z > 0 ? 1 - p : p;
}

/** Modal yang tidak diketahui ditaksir dari rasio modal pesanan lain. @param {{ omzet: number, hpp: number, omzetTanpaModal: number }} b @param {number | null} rasio */
export function modalLengkap(b, rasio) {
	const taksir = b.omzetTanpaModal > 0 && rasio != null ? b.omzetTanpaModal * rasio : 0;
	return { modal: b.hpp + taksir, taksir, lengkap: b.omzetTanpaModal <= 0 || rasio != null };
}
/** Rasio modal terhadap omzet dari pesanan yang modalnya diketahui; null bila belum ada. @param {{ omzet: number, hpp: number, omzetTanpaModal: number }} b */
export const rasioModal = (b) => bagi(b.hpp, b.omzet - b.omzetTanpaModal);

/**
 * Angka turunan satu iklan.
 * @param {any} b baris berisi biaya, tayang, klik, kunjungan, pesanan, omzet, hpp, omzetTanpaModal
 * @param {{ rasio: number | null, labaPerPesanan: number | null }} u kondisi usaha secara keseluruhan
 */
export function lengkapi(b, u) {
	const m = modalLengkap(b, u.rasio), labaKotor = b.omzet - m.modal;
	// Laba kotor per pesanan = biaya iklan paling mahal yang masih balik modal
	const batasBiaya = b.pesanan >= 3 ? labaKotor / b.pesanan : u.labaPerPesanan;
	const r = { ...b, modal: m.modal, modalTaksir: m.taksir, modalLengkap: m.lengkap, labaKotor, laba: labaKotor - b.biaya, batasBiaya, biayaPerPesanan: bagi(b.biaya, b.pesanan), biayaPerKlik: bagi(b.biaya, b.klik), rasioKlik: bagi(b.klik, b.tayang), balik: bagi(b.omzet, b.biaya) };
	return { ...r, putusan: putusan(r) };
}
/** Mulai jumlah klik ini, kunjungan tercatat yang kurang dari sepersepuluhnya berarti tautannya tidak terlacak dengan benar. */
export const KLIK_TAK_TERLACAK = 50;
/**
 * Untung atau rugi hanya disebut bila datanya memang membedakan. Pada titik impas, biaya sebesar B seharusnya menghasilkan
 * λ = B / batas biaya pesanan; pesanan yang terjadi dibandingkan dengan sebaran Poisson(λ), batas kekeliruan 10%.
 * @param {any} b @returns {'untung' | 'rugi' | 'belum-pasti' | 'belum-terlacak' | 'belum-jalan' | 'tanpa-biaya' | 'modal-kosong'}
 */
export function putusan(b) {
	if (b.tanpaBiaya) return 'tanpa-biaya';
	if (b.biaya <= 0) return 'belum-jalan';
	if (b.ganda) return 'belum-terlacak';
	// Pelacakan yang bolong hanya mengurangi pesanan yang terlihat: untung tetap bisa dipercaya, rugi tidak
	const bolong = b.klik >= KLIK_TAK_TERLACAK && b.kunjungan < b.klik * 0.1;
	if (!b.modalLengkap) return bolong ? 'belum-terlacak' : 'modal-kosong';
	if (b.batasBiaya == null) return bolong ? 'belum-terlacak' : 'belum-pasti'; // belum ada satu pun penjualan sebagai pembanding
	if (b.batasBiaya <= 0) return 'rugi'; // dijual di bawah modal: iklan sebagus apa pun tetap rugi
	const l = b.biaya / b.batasBiaya;
	if (b.laba > 0 && 1 - poissonKum(b.pesanan - 1, l) < 0.1) return 'untung';
	if (bolong) return 'belum-terlacak';
	if (b.laba < 0 && poissonKum(b.pesanan, l) < 0.1) return 'rugi';
	return 'belum-pasti';
}
export const PUTUSAN = /** @type {Record<string, { nama: string, ket: string, nada: 'baik' | 'awas' | 'netral' }>} */ ({
	untung: { nama: 'Untung', ket: 'Laba dari iklan ini lebih besar daripada biayanya, dan pesanannya cukup banyak untuk disimpulkan.', nada: 'baik' },
	rugi: { nama: 'Rugi', ket: 'Biaya iklannya lebih besar daripada laba barang yang terjual.', nada: 'awas' },
	'belum-pasti': { nama: 'Belum pasti', ket: 'Pesanannya belum cukup untuk membedakan untung dari kebetulan. Biarkan berjalan dulu.', nada: 'netral' },
	'belum-terlacak': { nama: 'Belum terlacak', ket: 'Iklannya diklik, tetapi hampir tidak ada kunjungan yang tercatat di landing page. Periksa tautan tujuan iklan.', nada: 'awas' },
	'belum-jalan': { nama: 'Belum jalan', ket: 'Belum ada biaya pada periode ini.', nada: 'netral' },
	'tanpa-biaya': { nama: 'Biaya belum ada', ket: 'Pesanannya tercatat, tetapi biaya iklannya belum diisi.', nada: 'netral' },
	'modal-kosong': { nama: 'Modal belum diisi', ket: 'Harga beli produknya masih kosong, jadi laba belum bisa dihitung.', nada: 'netral' }
});

/** Jumlahkan beberapa baris. @param {any[]} b */
export function jumlahkan(b) {
	const n = { biaya: 0, tayang: 0, klik: 0, kunjungan: 0, pesanan: 0, omzet: 0, hpp: 0, omzetTanpaModal: 0 };
	for (const x of b) for (const k of /** @type {(keyof typeof n)[]} */ (Object.keys(n))) n[k] += Number(x[k]) || 0;
	return n;
}

/**
 * Perkiraan hasil anggaran. Rentangnya dari sebaran Poisson 80%, bukan janji.
 * @param {{ anggaran: number, hari: number, biayaPerKlik: number, konversi: number, nilaiPesanan: number, modal: number }} p konversi 0–1; modal per pesanan
 */
export function simulasi(p) {
	const biaya = p.anggaran * p.hari, klik = bagi(biaya, p.biayaPerKlik) ?? 0, pesanan = klik * p.konversi, labaPer = p.nilaiPesanan - p.modal;
	const lebar = 1.2816 * Math.sqrt(pesanan), n = [Math.max(0, pesanan - lebar), pesanan, pesanan + lebar];
	return {
		biaya, klik, pesanan, rendah: n[0], tinggi: n[2], omzet: pesanan * p.nilaiPesanan, laba: pesanan * labaPer - biaya, labaRendah: n[0] * labaPer - biaya, labaTinggi: n[2] * labaPer - biaya,
		/** Konversi terendah yang masih balik modal */ impas: labaPer > 0 ? p.biayaPerKlik / labaPer : null, balikImpas: labaPer > 0 ? p.nilaiPesanan / labaPer : null
	};
}

/**
 * Bandingkan dua versi iklan (uji dua proporsi). Diam bila datanya belum cukup.
 * @param {{ nama: string, kunjungan: number, pesanan: number }} a @param {{ nama: string, kunjungan: number, pesanan: number }} b
 */
export function bandingkan(a, b) {
	if (a.kunjungan < 100 || b.kunjungan < 100 || a.pesanan + b.pesanan < 10) return { cukup: false, menang: null, yakin: null };
	const pa = a.pesanan / a.kunjungan, pb = b.pesanan / b.kunjungan, p = (a.pesanan + b.pesanan) / (a.kunjungan + b.kunjungan), s = Math.sqrt(p * (1 - p) * (1 / a.kunjungan + 1 / b.kunjungan));
	if (!s) return { cukup: true, menang: null, yakin: 0 };
	const yakin = 2 * normalKum(Math.abs(pa - pb) / s) - 1;
	return { cukup: true, menang: yakin >= 0.95 ? (pa > pb ? a.nama : b.nama) : null, yakin };
}

/** Pindahkan sebagian anggaran dari iklan yang rugi ke yang untung; jumlah totalnya tetap. @param {any[]} iklan @param {number} [persen] */
export function pindahAnggaran(iklan, persen = 20) {
	const bisa = iklan.filter((i) => i.status === 'AKTIF' && i.anggaran > 0 && i.bisaAnggaran);
	const dari = bisa.filter((i) => i.putusan === 'rugi'), ke = bisa.filter((i) => i.putusan === 'untung').sort((a, b) => (b.balik || 0) - (a.balik || 0));
	if (!dari.length || !ke.length) return [];
	const turun = dari.map((i) => ({ id: i.id, nama: i.nama, lama: i.anggaran, baru: bulatAnggaran(i.anggaran * (1 - persen / 100)) }));
	let sisa = turun.reduce((n, t) => n + t.lama - t.baru, 0);
	const naik = [];
	for (const i of ke) { const t = Math.min(sisa, Math.floor((i.anggaran * persen) / 100 / 1000) * 1000); if (t >= 1000) { naik.push({ id: i.id, nama: i.nama, lama: i.anggaran, baru: i.anggaran + t }); sisa -= t; } }
	return naik.length ? [...turun, ...naik] : [];
}
/** Anggaran dibulatkan ke ribuan terdekat. @param {number} n */
export const bulatAnggaran = (n) => Math.max(1000, Math.round(n / 1000) * 1000);

/** Iklan jenuh: rasio klik turun lebih dari 30% dibanding pekan sebelumnya, dengan tayangan cukup. @param {{ tayang: number, klik: number }} kini @param {{ tayang: number, klik: number }} lalu */
export function jenuh(kini, lalu) {
	if (kini.tayang < 2000 || lalu.tayang < 2000 || lalu.klik < 20) return null;
	const a = kini.klik / kini.tayang, b = lalu.klik / lalu.tayang, turun = 1 - a / b;
	if (turun < 0.3) return null;
	const p = (kini.klik + lalu.klik) / (kini.tayang + lalu.tayang), z = (b - a) / Math.sqrt(p * (1 - p) * (1 / kini.tayang + 1 / lalu.tayang));
	return z > 1.96 ? turun : null;
}
