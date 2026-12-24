/** Model pemotong dijalankan di utas terpisah supaya halaman tetap lancar. */
import * as ort from 'onnxruntime-web/wasm';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import model from './bahan/u2netp.onnx?url';
ort.env.wasm.wasmPaths = { wasm }; ort.env.wasm.numThreads = 1;
/** @type {Promise<ort.InferenceSession> | null} */ let sesi = null;
self.onmessage = async (/** @type {MessageEvent} */ e) => {
	const { id, d, sisi } = e.data;
	try { sesi ??= ort.InferenceSession.create(model); const s = await sesi, h = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', d, [1, 3, sisi, sisi]) }), o = /** @type {Float32Array} */ (h[s.outputNames[0]].data).slice(); self.postMessage({ id, o }, /** @type {any} */ ([o.buffer])); }
	catch (x) { sesi = null; self.postMessage({ id, galat: String(/** @type {any} */ (x)?.message || x) }); }
};
