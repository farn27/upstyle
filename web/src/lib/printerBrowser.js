/**
 * Cetak langsung ke printer thermal dari browser: Bluetooth (BLE), USB, atau port serial.
 * Hanya Chrome dan Edge yang mendukung; browser lain tetap memakai jendela cetak biasa.
 * Aplikasi desktop memakai Rust (desktopKasir.js), bukan berkas ini.
 */
import { susunStruk, susunBukaLaci, muatPenyusun } from './strukEscpos.js';

/**
 * @typedef {'bluetooth' | 'usb' | 'serial'} Sambungan
 * @typedef {{ sambungan: Sambungan | '', nama: string, id: string, lebar: number, potong: boolean, laci: boolean, otomatis: boolean }} PrinterWeb
 * @typedef {{ nama: string, id: string, tulis: (data: Uint8Array) => Promise<void> }} Saluran
 */

const KUNCI = 'bizgrow_printer_web';
/** @type {PrinterWeb} */
const BAWAAN = { sambungan: '', nama: '', id: '', lebar: 58, potong: false, laci: false, otomatis: true };

/** @type {Record<Sambungan, string>} */
export const NAMA_SAMBUNGAN = { bluetooth: 'Bluetooth', usb: 'Kabel USB', serial: 'Port serial / Bluetooth komputer' };

/** Sambungan yang bisa dipakai di perangkat ini. @returns {Sambungan[]} */
export function dukungan() {
	if (typeof navigator === 'undefined') return [];
	return /** @type {Sambungan[]} */ (['bluetooth', 'usb', 'serial'].filter((k) => k in navigator));
}

/** Pengaturan printer di perangkat ini, atau null bila browsernya tidak mendukung. @returns {PrinterWeb | null} */
export function bacaPrinterWeb() {
	const bisa = dukungan();
	if (!bisa.length) return null;
	/** @type {PrinterWeb} */
	let p = { ...BAWAAN };
	try {
		p = { ...p, ...JSON.parse(localStorage.getItem(KUNCI) || '{}') };
	} catch { /* pengaturan rusak atau penyimpanan diblokir: pakai bawaan */ }
	if (p.sambungan && !bisa.includes(p.sambungan)) p.sambungan = '';
	if (p.sambungan) muatPenyusun().catch(() => {}); // ikut tersimpan untuk kasir tanpa internet
	return p;
}

/** @param {PrinterWeb} p */
export function simpanPrinterWeb(p) {
	localStorage.setItem(KUNCI, JSON.stringify(p));
}

/** Galat yang pesannya boleh langsung dibaca kasir. */
export class GalatPrinter extends Error {}

const jeda = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** @template T @param {Promise<T>} janji @param {number} ms @param {string} pesan @returns {Promise<T>} */
function batasi(janji, ms, pesan) {
	/** @type {any} */
	let t;
	return Promise.race([janji, new Promise((_, tolak) => { t = setTimeout(() => tolak(new GalatPrinter(pesan)), ms); })]).finally(() => clearTimeout(t));
}

// ── Bluetooth ────────────────────────────────────────────────────────────────

const uuid = (/** @type {string} */ pendek) => `0000${pendek}-0000-1000-8000-00805f9b34fb`;
/** Layanan yang dipakai printer thermal BLE di pasaran. Browser hanya membuka layanan yang disebut di sini. */
const LAYANAN_BLE = [
	uuid('18f0'), uuid('ff00'), uuid('ffe0'), uuid('fff0'), uuid('ffe5'), uuid('ae30'), uuid('af30'),
	'49535343-fe7d-4ae5-8fa9-9fafd205e455', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '6e400001-b5a3-f393-e0a9-e50e24dcca9e'
];

/** @param {any} alat BluetoothDevice @returns {Promise<Saluran>} */
async function salurkanBle(alat) {
	const server = await batasi(alat.gatt.connect(), 12_000, 'Printer tidak menjawab. Pastikan printer menyala dan tidak sedang dipakai HP lain.');
	/** @type {any} */
	let tujuan = null;
	for (const layanan of await server.getPrimaryServices()) {
		for (const c of await layanan.getCharacteristics()) {
			if (!c.properties.write && !c.properties.writeWithoutResponse) continue;
			// Beberapa printer punya beberapa jalur tulis; yang pertama di layanan paling dikenal didahulukan
			if (!tujuan || LAYANAN_BLE.indexOf(layanan.uuid) < LAYANAN_BLE.indexOf(tujuan.service.uuid)) tujuan = c;
		}
	}
	if (!tujuan) {
		alat.gatt.disconnect();
		throw new GalatPrinter('Perangkat ini bukan printer struk yang didukung browser. Coba lewat kabel USB, aplikasi HP, atau aplikasi desktop.');
	}
	return {
		nama: alat.name || 'Printer Bluetooth',
		id: alat.id,
		async tulis(data) {
			if (!alat.gatt.connected) throw new Error('terputus');
			for (let i = 0; i < data.length; i += 100) {
				const potongan = data.slice(i, i + 100);
				if (tujuan.properties.write) await tujuan.writeValueWithResponse(potongan);
				else {
					await tujuan.writeValueWithoutResponse(potongan);
					await jeda(20); // tanpa balasan: beri waktu supaya memori printer tidak penuh
				}
			}
		}
	};
}

// ── USB ──────────────────────────────────────────────────────────────────────

const KELAS_PRINTER = 7;

/** @param {any} alat USBDevice @returns {Promise<Saluran>} */
async function salurkanUsb(alat) {
	try {
		if (!alat.opened) await alat.open();
		if (!alat.configuration) await alat.selectConfiguration(alat.configurations[0]?.configurationValue ?? 1);
		for (const antar of alat.configuration.interfaces) {
			for (const alt of antar.alternates) {
				const keluar = alt.endpoints.find((/** @type {any} */ x) => x.direction === 'out' && x.type === 'bulk');
				if (alt.interfaceClass !== KELAS_PRINTER || !keluar) continue;
				if (!antar.claimed) await alat.claimInterface(antar.interfaceNumber);
				if (antar.alternate?.alternateSetting !== alt.alternateSetting) await alat.selectAlternateInterface(antar.interfaceNumber, alt.alternateSetting);
				return {
					nama: alat.productName || 'Printer USB',
					id: `${alat.vendorId}:${alat.productId}:${alat.serialNumber || ''}`,
					async tulis(data) {
						for (let i = 0; i < data.length; i += 4096) {
							const hasil = await batasi(alat.transferOut(keluar.endpointNumber, data.slice(i, i + 4096)), 15_000, 'Printer tidak menerima data. Periksa kertas dan tutup printernya.');
							if (/** @type {any} */ (hasil).status !== 'ok') throw new Error('transfer gagal');
						}
					}
				};
			}
		}
	} catch (e) {
		if (e instanceof GalatPrinter) throw e;
		await alat.close().catch(() => {});
		throw new GalatPrinter(
			/Windows/.test(navigator.userAgent)
				? 'Windows memegang printer ini, jadi browser tidak bisa memakainya langsung. Pakai aplikasi desktop Bizgrow atau jendela cetak biasa.'
				: 'Printer USB tidak bisa dibuka. Cabut lalu pasang lagi kabelnya, dan tutup aplikasi lain yang memakainya.'
		);
	}
	await alat.close().catch(() => {});
	throw new GalatPrinter('Perangkat USB ini bukan printer.');
}
const idUsb = (/** @type {any} */ d) => `${d.vendorId}:${d.productId}:${d.serialNumber || ''}`;

// ── Serial ───────────────────────────────────────────────────────────────────

/** @param {any} port SerialPort @returns {Promise<Saluran>} */
async function salurkanSerial(port) {
	try {
		if (!port.writable) await batasi(port.open({ baudRate: 9600 }), 12_000, 'Printer tidak menjawab. Pastikan printer menyala.');
	} catch (e) {
		if (e instanceof GalatPrinter) throw e;
		throw new GalatPrinter('Port ini tidak bisa dibuka. Pastikan printer menyala dan tidak sedang dipakai aplikasi lain.');
	}
	return {
		nama: 'Printer serial',
		id: 'serial',
		async tulis(data) {
			const penulis = port.writable.getWriter();
			try {
				await batasi(penulis.write(data), 20_000, 'Printer tidak menerima data. Periksa kertas dan sambungannya.');
			} finally {
				penulis.releaseLock();
			}
		}
	};
}

// ── Bersama ──────────────────────────────────────────────────────────────────

/** @type {{ jenis: Sambungan, alat: any, saluran: Saluran } | null} */
let aktif = null;

/** @param {Sambungan} jenis @param {any} alat */
async function pakai(jenis, alat) {
	const saluran = await { bluetooth: salurkanBle, usb: salurkanUsb, serial: salurkanSerial }[jenis](alat);
	aktif = { jenis, alat, saluran };
	return saluran;
}

/**
 * Minta pengguna memilih printer. Harus dipanggil dari ketukan tombol (aturan browser).
 * @param {Sambungan} jenis @returns {Promise<{ nama: string, id: string } | null>} null bila dibatalkan
 */
export async function pilihPrinter(jenis) {
	const nav = /** @type {any} */ (navigator);
	/** @type {any} */
	let alat;
	try {
		if (jenis === 'bluetooth') alat = await nav.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: LAYANAN_BLE });
		else if (jenis === 'usb') alat = await nav.usb.requestDevice({ filters: [{ classCode: KELAS_PRINTER }] });
		else alat = await nav.serial.requestPort();
	} catch (e) {
		const nama = /** @type {any} */ (e)?.name;
		if (nama === 'NotFoundError' && !/adapter|globally disabled/i.test(String(/** @type {any} */ (e).message))) return null; // jendela pilihan ditutup
		if (nama === 'SecurityError') throw new GalatPrinter('Ketuk tombolnya sekali lagi untuk memilih printer.');
		throw new GalatPrinter(jenis === 'bluetooth' ? 'Bluetooth belum aktif di perangkat ini.' : 'Daftar printer tidak bisa dibuka.');
	}
	const { nama, id } = await pakai(jenis, alat);
	return { nama, id };
}

/** Sambungkan lagi printer yang sudah pernah diizinkan, tanpa bertanya. @param {PrinterWeb} p @returns {Promise<Saluran | null>} */
async function sambungUlang(p) {
	const nav = /** @type {any} */ (navigator);
	const jenis = /** @type {Sambungan} */ (p.sambungan);
	/** @type {any} */
	let alat = aktif?.jenis === jenis ? aktif.alat : null;
	if (!alat && jenis === 'bluetooth') alat = (await nav.bluetooth.getDevices?.() ?? []).find((/** @type {any} */ d) => d.id === p.id);
	if (!alat && jenis === 'usb') alat = (await nav.usb.getDevices()).find((/** @type {any} */ d) => idUsb(d) === p.id);
	if (!alat && jenis === 'serial') {
		const semua = await nav.serial.getPorts();
		alat = semua.length === 1 ? semua[0] : null; // port serial tidak punya nama; lebih dari satu harus dipilih
	}
	return alat ? pakai(jenis, alat) : null;
}

/** @type {Promise<unknown>} */
let giliran = Promise.resolve();

/**
 * Kirim data ke printer, satu per satu. Gagal selalu melempar galat supaya struk yang tidak keluar ketahuan.
 * @param {PrinterWeb} p @param {Uint8Array} data @param {{ bolehPilih?: boolean }} [opsi] bolehPilih: dipanggil dari ketukan tombol
 */
export function kirimKePrinter(p, data, { bolehPilih = false } = {}) {
	const kerja = async () => {
		if (!p.sambungan) throw new GalatPrinter('Printer belum dipilih.');
		if (aktif?.jenis === p.sambungan) {
			try {
				// Percobaan pertama hanya bila masih tersambung; sesudah data mulai terkirim, tidak diulang supaya struk tidak dobel
				if (p.sambungan !== 'bluetooth' || aktif.alat.gatt.connected) return await tulis(aktif.saluran, data);
			} catch (e) {
				if (p.sambungan !== 'usb' || !/disconnected|terbuka|must be opened/i.test(String(e))) throw e;
				aktif = null; // kabel sempat dicabut
			}
		}
		let saluran = await sambungUlang(p).catch((e) => { if (e instanceof GalatPrinter) throw e; return null; });
		if (!saluran && bolehPilih) {
			const dipilih = await pilihPrinter(p.sambungan);
			if (!dipilih) throw new GalatPrinter('Printer belum dipilih, jadi struk belum tercetak.');
			saluran = aktif?.saluran ?? null;
		}
		if (!saluran) throw new GalatPrinter('Printer belum tersambung. Tekan Cetak untuk menyambungkan.');
		await tulis(saluran, data);
	};
	const hasil = giliran.then(kerja);
	giliran = hasil.catch(() => {});
	return hasil;
}

/** @param {Saluran} saluran @param {Uint8Array} data */
async function tulis(saluran, data) {
	try {
		await saluran.tulis(data);
	} catch (e) {
		if (e instanceof GalatPrinter) throw e;
		if (aktif?.jenis === 'usb' && /disconnected|must be opened/i.test(String(e))) throw e;
		throw new GalatPrinter('Sambungan ke printer terputus. Periksa kertasnya, lalu tekan Cetak untuk mengulang.');
	}
}

/** @param {PrinterWeb} p @param {import('./strukEscpos.js').Struk} struk @param {{ laci?: boolean, bolehPilih?: boolean }} [opsi] */
export async function cetakStrukWeb(p, struk, { laci = false, bolehPilih = false } = {}) {
	await kirimKePrinter(p, await susunStruk(struk, { lebar: p.lebar, potong: p.potong, laci: laci && p.laci }), { bolehPilih });
}

/** @param {PrinterWeb} p */
export async function bukaLaciWeb(p) {
	await kirimKePrinter(p, await susunBukaLaci());
}

/** @param {unknown} e */
export function pesanPrinter(e) {
	if (e instanceof GalatPrinter) return e.message;
	console.error('[printer]', e);
	return 'Struk belum tercetak. Periksa printer, lalu coba lagi.';
}

export const STRUK_CONTOH = {
	usaha: 'Tes Printer', nomor: 'CONTOH', waktu: '', info: [{ label: 'Kasir', nilai: 'Bizgrow' }],
	items: [{ nama: 'Kopi susu', qty: 2, harga: 12000, catatan: '' }, { nama: 'Roti bakar cokelat keju', qty: 1, harga: 18500, catatan: 'Tanpa gula' }],
	rincian: [], total: 42500, bayar: [{ label: 'TUNAI', nilai: 50000 }], kembali: 7500, kaki: 'Kalau tulisan ini terbaca, printer siap dipakai.'
};
