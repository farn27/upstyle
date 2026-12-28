/**
 * Pembaca barcode dan QR di browser. Chrome Android memakai pembaca bawaan sistem; browser lain (iPhone, Firefox,
 * Chrome Windows) memakai ZXing-C++ lewat WebAssembly dari server sendiri, bukan dari CDN.
 */
const FORMAT = /** @type {const} */ (['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code']);

/** @returns {Promise<{ detect: (sumber: any) => Promise<{ rawValue: string, format: string }[]>, bawaan: boolean }>} */
export async function buatPemindai() {
	const Bawaan = /** @type {any} */ (globalThis).BarcodeDetector;
	if (Bawaan) {
		try {
			const bisa = await Bawaan.getSupportedFormats();
			if (FORMAT.every((f) => bisa.includes(f))) {
				const alat = new Bawaan({ formats: [...FORMAT] });
				return { detect: (s) => alat.detect(s), bawaan: true };
			}
		} catch { /* pembaca bawaan ada tetapi tidak berfungsi → pakai cadangan */ }
	}
	const [{ BarcodeDetector, prepareZXingModule }, { default: wasm }] = await Promise.all([import('barcode-detector/ponyfill'), import('zxing-wasm/reader/zxing_reader.wasm?url')]);
	prepareZXingModule({ overrides: { locateFile: (/** @type {string} */ f, /** @type {string} */ awal) => (f.endsWith('.wasm') ? wasm : awal + f) } });
	const alat = new BarcodeDetector({ formats: [...FORMAT] });
	return { detect: (s) => alat.detect(s), bawaan: false };
}
