/**
 * Pembuat video iklan di peramban. Tiap bingkai digambar lalu dikodekan di perangkat (WebCodecs), jadi tidak ada biaya server.
 * Meta dan TikTok menerima MP4 H.264; bila peramban tidak bisa membuatnya, hasilnya dikatakan terus terang.
 */
import { gambarIklan, siapkanHuruf } from './kanvas.js';
/** @typedef {{ gambar: any, bening?: boolean, judul: string, sub: string, detik: number, zoom?: number, klip?: import('./klip.js').Klip | null }} Adegan */
/** @typedef {{ adegan: Adegan[], penutup: { aktif: boolean, judul: string, sub: string, harga: string, coret: string, tombol: string, detik: number, gambar?: any }, tata: string, alih: 'halus' | 'geser' | 'potong', warna: string, aksen: string, huruf: string, merek: string, musik: AudioBuffer | null, keras: number }} Rancangan */
/** @typedef {{ berkas: Blob, akhiran: 'mp4' | 'webm', h264: boolean, tanpaSuara: boolean }} HasilVideo */

export const UKURAN_VIDEO = /** @type {[string, string, number, number][]} */ ([['9:16', 'Story, Reels, TikTok', 720, 1280], ['4:5', 'Feed tegak', 720, 900], ['1:1', 'Persegi', 720, 720], ['16:9', 'Mendatar', 1280, 720]]);
export const FPS = 30, ALIH = 0.45, MAKS_DETIK = 60;
// Penutup memakai foto adegan pertama, karena harganya juga harga produk pertama
const potongan = (/** @type {Rancangan} */ r) => [...r.adegan.map((a) => ({ ...a, akhir: false })), ...(r.penutup.aktif ? [{ gambar: r.penutup.gambar || r.adegan[0]?.gambar, bening: r.adegan[0]?.bening, judul: r.penutup.judul, sub: r.penutup.sub, detik: r.penutup.detik, akhir: true }] : [])];
export const lamaVideo = (/** @type {Rancangan} */ r) => potongan(r).reduce((n, a) => n + a.detik, 0);

/** @param {CanvasRenderingContext2D} c @param {number} W @param {number} H @param {Rancangan} r @param {number} t detik */
export function gambarBingkai(c, W, H, r, t) {
	const p = potongan(r); if (!p.length) return;
	let i = 0, mulai = 0; while (i < p.length - 1 && t >= mulai + p[i].detik) mulai += p[i++].detik;
	const satu = (/** @type {number} */ j, /** @type {number} */ d, /** @type {CanvasRenderingContext2D} */ x = c) => {
		// Tulisan lama hilang sebelum tulisan baru muncul, supaya tidak pernah bertumpuk
		const a = p[j], arah = j % 2 ? 1 - d / a.detik : d / a.detik, halus = r.alih !== 'potong', masuk = Math.max(0, Math.min((d - (halus && j > 0 ? ALIH * 0.6 : 0)) / 0.9, halus && j < p.length - 1 ? (a.detik - d) / 0.35 : 1));
		gambarIklan(x, W, H, a.akhir ? { gambar: a.gambar, bening: a.bening, tata: r.tata === 'polos' ? 'sorot' : r.tata === 'penuh' ? 'panel' : r.tata, warna: r.warna, aksen: r.aksen, huruf: r.huruf, merek: r.merek, judul: a.judul, sub: a.sub, harga: r.penutup.harga, coret: r.penutup.coret, tombol: r.penutup.tombol, masuk }
			: { gambar: a.gambar, bening: a.bening, tata: r.tata, warna: r.warna, aksen: r.aksen, huruf: r.huruf, merek: j === 0 ? r.merek : '', judul: a.judul, sub: a.sub, zoom: a.zoom, gerak: Math.max(0, Math.min(1, arah)), masuk });
	};
	const d = t - mulai, lewat = i > 0 && d < ALIH && r.alih !== 'potong' ? d / ALIH : 1;
	if (lewat >= 1) return satu(i, d);
	const s = 1 - (1 - lewat) ** 3;
	satu(i - 1, p[i - 1].detik + d);
	// Adegan baru digambar di kanvas terpisah supaya kedua gambar bisa ditumpuk utuh
	const k = lapis(W, H); satu(i, d, /** @type {CanvasRenderingContext2D} */ (k.getContext('2d')));
	c.save(); if (r.alih === 'halus') { c.globalAlpha = s; c.drawImage(k, 0, 0); } else { c.drawImage(k, W * (1 - s), 0); } c.restore();
}
/** @type {HTMLCanvasElement | null} */ let _lapis = null;
const lapis = (/** @type {number} */ W, /** @type {number} */ H) => { _lapis ||= document.createElement('canvas'); if (_lapis.width !== W || _lapis.height !== H) { _lapis.width = W; _lapis.height = H; } return _lapis; };

/** Klip AI dimajukan ke waktu yang sama dengan bingkai yang akan digambar, termasuk saat ia sedang memudar. @param {Rancangan} r @param {number} t */
async function majukanKlip(r, t) { let m = 0; for (const a of r.adegan) { if (a.klip && t >= m && t < m + a.detik + ALIH) await a.klip.ke(t - m); m += a.detik; } }

/** Musik dipotong sepanjang video, dikecilkan sesuai pilihan, dan memudar di ujungnya. @param {AudioBuffer} m @param {number} detik @param {number} keras */
export async function potongMusik(m, detik, keras) {
	const k = new OfflineAudioContext(2, Math.ceil(detik * 48000), 48000), s = k.createBufferSource(), g = k.createGain(); s.buffer = m; s.loop = m.duration < detik; g.gain.setValueAtTime(keras, 0); g.gain.setValueAtTime(keras, Math.max(0, detik - 1)); g.gain.linearRampToValueAtTime(0, detik);
	s.connect(g).connect(k.destination); s.start(); return k.startRendering();
}
/** Laju data dipilih supaya hasilnya muat di pustaka (4 MB) bila diminta. */
export const lajuVideo = (/** @type {number} */ detik, /** @type {number} */ piksel, /** @type {boolean} */ muat) => { const bagus = Math.round(piksel * 5.2); return muat ? Math.min(bagus, Math.floor((3.5 * 1024 * 1024 * 8) / detik) - 128000) : bagus; };

/**
 * @param {Rancangan} r @param {{ lebar: number, tinggi: number, muat: boolean, kemajuan: (n: number) => void, batal: AbortSignal }} o
 * @returns {Promise<HasilVideo>}
 */
export async function buatVideo(r, o) {
	const detik = lamaVideo(r); await siapkanHuruf(r.huruf);
	return kodekan({ detik, suara: r.musik ? await potongMusik(r.musik, detik, r.keras) : null, sebelum: (t) => majukanKlip(r, t), gambar: (c, W, H, t) => gambarBingkai(c, W, H, r, t) }, o);
}
/** @typedef {{ detik: number, suara: AudioBuffer | null, sebelum?: (t: number) => Promise<void> | void, gambar: (c: CanvasRenderingContext2D, W: number, H: number, t: number) => void }} Film */
/** @typedef {{ lebar: number, tinggi: number, muat: boolean, laju?: number, batal: AbortSignal, kemajuan: (n: number) => void }} Keluaran */
/** Satu film apa pun menjadi berkas video. @param {Film} f @param {Keluaran} o @returns {Promise<HasilVideo>} */
export async function kodekan(f, o) {
	const { detik, suara } = f, { lebar: W, tinggi: H } = o, k = document.createElement('canvas'); k.width = W; k.height = H; const c = /** @type {CanvasRenderingContext2D} */ (k.getContext('2d', { alpha: false }));
	const laju = o.muat || !o.laju ? lajuVideo(detik, W * H, o.muat) : o.laju;
	if (typeof VideoEncoder === 'undefined') return rekam(f, o, k, c, detik, suara, laju);
	const M = await import('mediabunny'), mp4 = new M.Mp4OutputFormat({ fastStart: 'in-memory' }), webm = new M.WebMOutputFormat();
	const h264 = await M.getFirstEncodableVideoCodec(['avc'], { width: W, height: H, bitrate: laju }), lain = h264 ? null : await M.getFirstEncodableVideoCodec(webm.getSupportedVideoCodecs(), { width: W, height: H, bitrate: laju });
	if (!h264 && !lain) return rekam(f, o, k, c, detik, suara, laju);
	const format = h264 ? mp4 : webm, hasil = new M.Output({ format, target: new M.BufferTarget() }), gambar = new M.CanvasSource(k, { codec: /** @type {any} */ (h264 || lain), bitrate: laju, keyFrameInterval: 2 }); hasil.addVideoTrack(gambar, { frameRate: FPS });
	// Firefox dan sebagian Chromium tidak punya pengolah AAC bawaan; pengganti ini hanya diunduh saat dibutuhkan
	if (suara && h264 && !(await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 128000 }))) await import('@mediabunny/aac-encoder').then((a) => a.registerAacEncoder()).catch(() => {});
	const kode = suara ? await M.getFirstEncodableAudioCodec(h264 ? ['aac'] : ['opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: 128000 }) : null, bunyi = kode ? new M.AudioBufferSource({ codec: kode, bitrate: 128000 }) : null; if (bunyi) hasil.addAudioTrack(bunyi);
	try {
		await hasil.start();
		if (bunyi && suara) { await bunyi.add(suara); bunyi.close(); }
		const n = Math.round(detik * FPS);
		for (let i = 0; i < n; i++) {
			if (o.batal.aborted) throw new DOMException('Dibatalkan', 'AbortError');
			await f.sebelum?.(i / FPS); f.gambar(c, W, H, i / FPS); await gambar.add(i / FPS, 1 / FPS);
			if (i % 6 === 0) { o.kemajuan(i / n); await new Promise((y) => setTimeout(y)); }
		}
		gambar.close(); await hasil.finalize(); o.kemajuan(1);
	} catch (e) { await hasil.cancel().catch(() => {}); throw e; }
	return { berkas: new Blob([/** @type {ArrayBuffer} */ (hasil.target.buffer)], { type: h264 ? 'video/mp4' : 'video/webm' }), akhiran: h264 ? 'mp4' : 'webm', h264: !!h264, tanpaSuara: !!suara && !bunyi };
}
/** Peramban lama: video direkam langsung sambil diputar. @param {Film} f @param {Keluaran} o @param {HTMLCanvasElement} k @param {CanvasRenderingContext2D} c @param {number} detik @param {AudioBuffer | null} suara @param {number} laju @returns {Promise<HasilVideo>} */
async function rekam(f, o, k, c, detik, suara, laju) {
	const tipe = typeof MediaRecorder === 'undefined' || !k.captureStream ? null : ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
	if (!tipe) throw new Error('Peramban ini belum bisa membuat video. Pakai Chrome, Edge, atau Safari versi terbaru.');
	const s = k.captureStream(FPS); /** @type {AudioContext | null} */ let ac = null;
	if (suara) { ac = new AudioContext(); const t = ac.createMediaStreamDestination(), b = ac.createBufferSource(); b.buffer = suara; b.connect(t); b.start(); s.addTrack(t.stream.getAudioTracks()[0]); }
	/** @type {Blob[]} */ const bagian = []; const m = new MediaRecorder(s, { mimeType: tipe, videoBitsPerSecond: laju }); m.ondataavailable = (e) => { if (e.data.size) bagian.push(e.data); };
	const usai = new Promise((y) => { m.onstop = y; }), awal = performance.now(); m.start(1000);
	try {
		await /** @type {Promise<void>} */ (new Promise((y, t) => { const satu = () => { const d = (performance.now() - awal) / 1000; if (o.batal.aborted) return t(new DOMException('Dibatalkan', 'AbortError')); f.gambar(c, k.width, k.height, Math.min(d, detik - 0.001)); o.kemajuan(Math.min(1, d / detik)); d >= detik ? y() : setTimeout(satu, 1000 / FPS); }; satu(); }));
	} finally { m.stop(); await usai; s.getTracks().forEach((t) => t.stop()); await ac?.close(); }
	const mp4 = tipe.startsWith('video/mp4'); return { berkas: new Blob(bagian, { type: mp4 ? 'video/mp4' : 'video/webm' }), akhiran: mp4 ? 'mp4' : 'webm', h264: mp4, tanpaSuara: false };
}
