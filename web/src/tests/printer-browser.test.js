/** Cetak langsung dari browser: susunan struk, tiga jenis sambungan, dan galat yang tidak boleh diam-diam. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { angka, bersih, bungkus, duaKolom, susunBukaLaci, susunLabel, susunStruk } from '../lib/strukEscpos.js';

const ESC = 0x1b;
const GS = 0x1d;
/** Buang perintah printer, sisakan teksnya. @param {Uint8Array} b */
function teks(b) {
	let s = '';
	for (let i = 0; i < b.length; i++) {
		if (b[i] === ESC || b[i] === GS) {
			const c = String.fromCharCode(b[i + 1]);
			i += b[i] === ESC && c === '@' ? 1 : c === 'p' && b[i] === ESC ? 4 : c === 'V' ? (b[i + 2] > 48 ? 3 : 2) : 2;
		} else if (b[i] === 0x1c) i += 1;
		else if (b[i] !== 13) s += String.fromCharCode(b[i]);
	}
	return s;
}
const ada = (/** @type {Uint8Array} */ b, /** @type {number[]} */ pola) => Buffer.from(b).includes(Buffer.from(pola));
const struk = {
	usaha: 'Kedai Kopi Senja', nomor: 'ORD-1', waktu: '28/12/2026 10.00',
	info: [{ label: 'Kasir', nilai: 'Budi' }, { label: 'Meja', nilai: '' }],
	items: [{ nama: 'Es kopi susu gula aren ukuran besar sekali', qty: 2, harga: 18000, catatan: 'Tanpa es' }],
	rincian: [{ label: 'Diskon', nilai: -1000 }], total: 35000, bayar: [{ label: 'TUNAI', nilai: 50000 }], kembali: 15000, kaki: 'Terima kasih'
};

describe('susunan struk', () => {
	it('angka, teks, dan kolom', () => {
		expect([angka(1234567), angka(-1000), angka(999), angka('x'), angka(12.6)]).toEqual(['1.234.567', '-1.000', '999', '0', '13']);
		expect(bersih('Café ½ “enak” 😀\n—  ok×2')).toBe('Cafe 1/2 "enak" - okx2');
		expect(bungkus('satu dua tigaempatlima', 8)).toEqual(['satu dua', 'tigaempa', 'tlima']);
		expect(duaKolom('Total', '10.000', 16)).toEqual(['Total     10.000']);
		expect(duaKolom('Nama yang panjang', '10.000', 12)).toEqual(['Nama yang', 'panjang', '      10.000']);
	});

	for (const lebar of [58, 80])
		it(`kertas ${lebar} mm: lengkap dan tidak ada baris yang lewat batas`, async () => {
			const t = teks(await susunStruk(struk, { lebar }));
			for (const x of ['Kedai Kopi', 'Senja', 'ORD-1', 'Budi', '2 x 18.000', '36.000', '* Tanpa es', '-1.000', 'Rp35.000', '50.000', '15.000', 'Terima kasih']) expect(t).toContain(x);
			expect(t).not.toContain('Meja'); // isian kosong tidak dicetak
			const baris = t.split('\n');
			expect(Math.max(...baris.map((b) => b.length))).toBe(lebar === 80 ? 48 : 32);
			expect(baris.find((b) => b.startsWith('TOTAL'))).toHaveLength(lebar === 80 ? 48 : 32);
		});

	it('nama produk tidak bisa menyelipkan perintah printer', async () => {
		const jahat = { ...struk, items: [{ nama: 'Kopi\x1bp\x00\x19\xfa\x1dV\x00', qty: 1, harga: 1, catatan: '\x1b@' }] };
		const b = await susunStruk(jahat, { lebar: 58 });
		expect(ada(b, [ESC, 0x70])).toBe(false);
		expect(ada(b, [GS, 0x56])).toBe(false);
	});

	it('laci dan potong kertas hanya bila diminta', async () => {
		const b = await susunStruk(struk, { lebar: 58, laci: true, potong: true });
		expect([ada(b, [ESC, 0x70]), ada(b, [GS, 0x56])]).toEqual([true, true]);
		expect(ada(await susunBukaLaci(), [ESC, 0x70])).toBe(true);
	});

	it('label barcode memakai perintah barcode printer', async () => {
		const b = await susunLabel([{ nama: 'Kopi', harga: 12000, kode: '2000000000015', jenis: 'EAN13' }, { nama: 'Teh', harga: 5000, kode: 'TEH-01', jenis: 'CODE128' }], { lebar: 58 });
		expect(Buffer.from(b).filter((x, i, a) => x === GS && a[i + 1] === 0x6b)).toHaveLength(2);
		expect(teks(b)).toContain('Rp12.000');
	});
});

describe('sambungan', () => {
	/** @type {number[]} */ let kertas;
	/** @type {typeof import('../lib/printerBrowser.js')} */ let m;
	const bawaan = { nama: 'x', id: 'x', lebar: 58, potong: false, laci: false, otomatis: true };
	const data = new Uint8Array(1050).map((_, i) => i % 200);

	/** @param {any} nav */
	async function pasang(nav) {
		vi.stubGlobal('navigator', { userAgent: 'uji', ...nav });
		vi.resetModules();
		m = await import('../lib/printerBrowser.js');
	}
	beforeEach(() => { kertas = []; });
	afterEach(() => vi.unstubAllGlobals());

	/** @param {any} [o] */
	function ble(o = {}) {
		const c = {
			properties: { write: !o.tanpaBalasan, writeWithoutResponse: true }, service: { uuid: '000018f0-0000-1000-8000-00805f9b34fb' },
			writeValueWithResponse: async (/** @type {Uint8Array} */ b) => { if (o.putusSetelah && kertas.length >= o.putusSetelah) { alat.gatt.connected = false; throw new Error('GATT'); } kertas.push(...b); },
			writeValueWithoutResponse: async (/** @type {Uint8Array} */ b) => void kertas.push(...b)
		};
		const alat = {
			id: 'ble1', name: 'RPP02N', kali: 0,
			gatt: {
				connected: false,
				async connect() { alat.kali++; this.connected = true; return { getPrimaryServices: async () => (o.bukanPrinter ? [] : [{ uuid: c.service.uuid, getCharacteristics: async () => [c] }]) }; },
				disconnect() { this.connected = false; }
			}
		};
		return { alat, nav: { bluetooth: { requestDevice: vi.fn(async () => alat) } } };
	}

	it('Bluetooth: tercetak utuh, dan tersambung lagi sendiri setelah printer tidur', async () => {
		const { alat, nav } = ble();
		await pasang(nav);
		expect(await m.pilihPrinter('bluetooth')).toEqual({ nama: 'RPP02N', id: 'ble1' });
		const p = { ...bawaan, sambungan: /** @type {const} */ ('bluetooth') };
		await m.kirimKePrinter(p, data);
		expect(kertas).toEqual([...data]);
		alat.gatt.connected = false;
		await m.kirimKePrinter(p, data);
		expect(alat.kali).toBe(2);
		expect(kertas).toHaveLength(2100);
		expect(nav.bluetooth.requestDevice).toHaveBeenCalledTimes(1);
	});

	it('Bluetooth: struk yang terputus di tengah memberi galat dan tidak dicetak dobel', async () => {
		const { nav } = ble({ putusSetelah: 300 });
		await pasang(nav);
		await m.pilihPrinter('bluetooth');
		await expect(m.kirimKePrinter({ ...bawaan, sambungan: 'bluetooth' }, data)).rejects.toThrow(/terputus/);
		expect(kertas).toHaveLength(300);
	});

	it('Bluetooth: perangkat yang bukan printer ditolak dengan penjelasan', async () => {
		const { nav, alat } = ble({ bukanPrinter: true });
		await pasang(nav);
		await expect(m.pilihPrinter('bluetooth')).rejects.toThrow(/bukan printer struk/);
		expect(alat.gatt.connected).toBe(false);
	});

	it('halaman dibuka ulang: cetak otomatis minta disambungkan, tombol Cetak membuka daftar printer', async () => {
		const { nav } = ble();
		await pasang(nav);
		const p = { ...bawaan, sambungan: /** @type {const} */ ('bluetooth') };
		await expect(m.kirimKePrinter(p, data)).rejects.toThrow(/belum tersambung/);
		expect(nav.bluetooth.requestDevice).not.toHaveBeenCalled();
		await m.kirimKePrinter(p, data, { bolehPilih: true });
		expect(kertas).toHaveLength(1050);
	});

	it('daftar printer ditutup = dibatalkan, bukan galat', async () => {
		await pasang({ bluetooth: { requestDevice: async () => { throw Object.assign(new Error('User cancelled the requestDevice() chooser.'), { name: 'NotFoundError' }); } } });
		expect(await m.pilihPrinter('bluetooth')).toBeNull();
	});

	/** @param {any} [o] */
	function usb(o = {}) {
		const alt = { alternateSetting: 0, interfaceClass: o.kelas ?? 7, endpoints: [{ direction: 'in', type: 'bulk', endpointNumber: 1 }, { direction: 'out', type: 'bulk', endpointNumber: 3 }] };
		const alat = {
			vendorId: 1046, productId: 20497, serialNumber: 'A1', productName: 'POS58', opened: false, dicabut: false, configurations: [{ configurationValue: 1 }],
			/** @type {any} */ configuration: null,
			async open() { if (o.dikunci) throw new Error('Access denied.'); this.opened = true; },
			async close() { this.opened = false; },
			async selectConfiguration() { this.configuration = { interfaces: [{ interfaceNumber: 0, claimed: false, alternate: alt, alternates: [alt] }] }; },
			async claimInterface() { this.configuration.interfaces[0].claimed = true; },
			async selectAlternateInterface() {},
			async transferOut(/** @type {number} */ ep, /** @type {Uint8Array} */ b) {
				if (this.dicabut) throw new Error('The device was disconnected.');
				expect(ep).toBe(3);
				kertas.push(...b);
				return { status: o.status ?? 'ok' };
			}
		};
		/** @type {any[]} */ const terpasang = [alat];
		return { alat, terpasang, nav: { usb: { requestDevice: async () => alat, getDevices: async () => terpasang } } };
	}

	it('USB: setelah halaman dibuka ulang langsung bisa mencetak tanpa memilih lagi', async () => {
		const { nav } = usb();
		await pasang(nav);
		await m.kirimKePrinter({ ...bawaan, sambungan: 'usb', id: '1046:20497:A1' }, data);
		expect(kertas).toEqual([...data]);
	});

	it('USB: kabel dicabut lalu dipasang lagi tetap mencetak sekali', async () => {
		const { nav, alat, terpasang } = usb();
		await pasang(nav);
		const p = { ...bawaan, sambungan: /** @type {const} */ ('usb'), id: '1046:20497:A1' };
		await m.kirimKePrinter(p, data);
		alat.dicabut = true;
		terpasang[0] = usb().alat;
		await m.kirimKePrinter(p, data);
		expect(kertas).toHaveLength(2100);
	});

	it('USB: dikunci sistem, bukan printer, dan transfer gagal semuanya ketahuan', async () => {
		for (const [o, pesan] of /** @type {[any, RegExp][]} */ ([[{ dikunci: true }, /tidak bisa dibuka/], [{ kelas: 3 }, /bukan printer/], [{ status: 'stall' }, /terputus/]])) {
			await pasang(usb(o).nav);
			await expect(m.kirimKePrinter({ ...bawaan, sambungan: 'usb', id: '1046:20497:A1' }, data)).rejects.toThrow(pesan);
		}
	});

	it('serial: dua struk bersamaan dicetak berurutan', async () => {
		/** @type {any} */
		const port = { writable: null, open: async () => { port.writable = new WritableStream({ write: async (b) => { await new Promise((r) => setTimeout(r, 5)); kertas.push(...b); } }); } };
		await pasang({ serial: { requestPort: async () => port, getPorts: async () => [port] } });
		const p = { ...bawaan, sambungan: /** @type {const} */ ('serial') };
		await Promise.all([m.kirimKePrinter(p, new Uint8Array([1, 1, 1])), m.kirimKePrinter(p, new Uint8Array([2, 2, 2]))]);
		expect(kertas).toEqual([1, 1, 1, 2, 2, 2]);
	});

	it('browser tanpa dukungan: tidak ada pengaturan printer, kasir tetap memakai jendela cetak', async () => {
		await pasang({});
		expect([m.dukungan(), m.bacaPrinterWeb()]).toEqual([[], null]);
	});
});
