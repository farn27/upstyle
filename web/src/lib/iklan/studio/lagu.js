/**
 * Musik iklan yang dibuat dari nol dengan sintesis suara, jadi bebas dipakai di iklan mana pun tanpa lisensi.
 * Bagian lagunya mengikuti jadwal adegan: pembuka sepi, masuk penuh saat produk muncul, lalu ditutup di adegan harga.
 */
import { GAYA, FPS, jadwal } from './gerak.js';
/** @typedef {OfflineAudioContext} A */
const SR = 48000, hz = (/** @type {number} */ m) => 440 * 2 ** ((m - 69) / 12);
const acak = (/** @type {number} */ s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** @param {A} k @param {number} detik @param {number} n @param {(i: number, t: number, s: number) => number} f */
const isi = (k, detik, n, f) => { const b = k.createBuffer(n, Math.ceil(detik * SR), SR); for (let c = 0; c < n; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = f(i, i / SR, c); } return b; };

/** @param {A} k @param {number} benih */
function alat(k, benih) {
	const r = acak(benih), derau = isi(k, 2, 1, () => r() * 2 - 1), utama = k.createGain(), pompa = k.createGain(), gema = k.createConvolver(), kirim = k.createGain(), tekan = k.createDynamicsCompressor();
	gema.buffer = isi(k, 1.9, 2, (_i, t) => (r() * 2 - 1) * Math.exp(-t * 3.4) * Math.min(1, t * 90)); tekan.threshold.value = -15; tekan.ratio.value = 3.2; tekan.attack.value = 0.006; tekan.release.value = 0.14;
	pompa.connect(utama); kirim.connect(gema); const g = k.createGain(); g.gain.value = 0.55; gema.connect(g).connect(utama); utama.connect(tekan).connect(k.destination);
	const amplop = (/** @type {number} */ t, /** @type {number} */ v, /** @type {number} */ serang, /** @type {number} */ lepas) => { const a = k.createGain(); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(v, t + serang); a.gain.exponentialRampToValueAtTime(0.0001, t + serang + lepas); return a; };
	const saring = (/** @type {BiquadFilterType} */ j, /** @type {number} */ f, q = 0.7) => { const s = k.createBiquadFilter(); s.type = j; s.frequency.value = f; s.Q.value = q; return s; };
	const geser = (/** @type {number} */ p) => { const s = k.createStereoPanner(); s.pan.value = p; return s; };
	const osil = (/** @type {OscillatorType} */ j, /** @type {number} */ f, /** @type {number} */ t, /** @type {number} */ l, det = 0) => { const o = k.createOscillator(); o.type = j; o.frequency.value = f; o.detune.value = det; o.start(t); o.stop(t + l); return o; };
	const desis = (/** @type {number} */ t, /** @type {number} */ l) => { const s = k.createBufferSource(); s.buffer = derau; s.loop = true; s.start(t, r()); s.stop(t + l); return s; };
	return {
		pompa, kirim,
		/** Tendangan: nada turun cepat, plus klik di depan. */
		kick(/** @type {number} */ t, v = 1, empuk = false) { const o = osil('sine', empuk ? 95 : 165, t, 0.5); o.frequency.setValueAtTime(empuk ? 95 : 165, t); o.frequency.exponentialRampToValueAtTime(empuk ? 46 : 49, t + (empuk ? 0.09 : 0.06)); o.connect(amplop(t, 0.95 * v, 0.002, empuk ? 0.3 : 0.34)).connect(utama); if (!empuk) desis(t, 0.02).connect(saring('highpass', 2500)).connect(amplop(t, 0.24 * v, 0.0005, 0.014)).connect(utama); pompa.gain.setValueAtTime(empuk ? 0.75 : 0.32, t); pompa.gain.linearRampToValueAtTime(1, t + (empuk ? 0.18 : 0.21)); },
		tepuk(/** @type {number} */ t, v = 1) { for (const [d, g] of [[0, 0.5], [0.011, 0.6], [0.024, 1]]) { const a = amplop(t + d, 0.42 * v * g, 0.001, d > 0.02 ? 0.17 : 0.02); desis(t + d, 0.25).connect(saring('bandpass', 1500, 0.9)).connect(a); a.connect(utama); a.connect(kirim); } },
		jentik(/** @type {number} */ t, v = 1) { const a = amplop(t, 0.36 * v, 0.0008, 0.07); desis(t, 0.1).connect(saring('bandpass', 2300, 2.4)).connect(a); a.connect(utama); a.connect(kirim); },
		simbal(/** @type {number} */ t, v = 1, l = 0.035, p = 0.15) { desis(t, l + 0.05).connect(saring('highpass', 8200)).connect(amplop(t, 0.17 * v, 0.001, l)).connect(geser(p)).connect(utama); },
		bas(/** @type {number} */ t, /** @type {number} */ m, /** @type {number} */ l, v = 1, buka = 620) { const s = saring('lowpass', buka, 5), a = amplop(t, 0.42 * v, 0.006, l); s.frequency.setValueAtTime(buka, t); s.frequency.exponentialRampToValueAtTime(150, t + l); osil('sawtooth', hz(m), t, l + 0.1).connect(s); osil('square', hz(m), t, l + 0.1, 6).connect(s); s.connect(a).connect(pompa); osil('sine', hz(m), t, l + 0.1).connect(amplop(t, 0.42 * v, 0.006, l)).connect(pompa); },
		/** Akor pendek yang tajam. */
		tusuk(/** @type {number} */ t, /** @type {number[]} */ n, l = 0.22, v = 1, buka = 2600) { const s = saring('lowpass', buka, 2), a = amplop(t, 0.115 * v, 0.004, l); s.frequency.setValueAtTime(buka, t); s.frequency.exponentialRampToValueAtTime(420, t + l); for (const m of n) for (const d of [-9, 8]) osil('sawtooth', hz(m), t, l + 0.1, d).connect(s); s.connect(a); a.connect(pompa); a.connect(kirim); },
		/** Piano listrik lembut (FM). */
		piano(/** @type {number} */ t, /** @type {number[]} */ n, /** @type {number} */ l, v = 1) { n.forEach((m, i) => { const o = osil('sine', hz(m), t + i * 0.014, l + 0.2), p = osil('sine', hz(m) * 2, t + i * 0.014, l + 0.2), d = k.createGain(); d.gain.setValueAtTime(hz(m) * 1.1, t); d.gain.exponentialRampToValueAtTime(hz(m) * 0.05, t + 0.7); p.connect(d).connect(o.frequency); const a = amplop(t + i * 0.014, 0.15 * v, 0.008, l); o.connect(a).connect(geser((i / n.length - 0.4) * 0.7)).connect(pompa); a.connect(kirim); }); },
		/** Bilah kayu yang ceria. */
		bilah(/** @type {number} */ t, /** @type {number} */ m, v = 1, p = 0) { const a = amplop(t, 0.3 * v, 0.002, 0.34); osil('sine', hz(m), t, 0.45).connect(a); osil('sine', hz(m) * 3.93, t, 0.12).connect(amplop(t, 0.1 * v, 0.001, 0.06)).connect(a); a.connect(geser(p)).connect(pompa); a.connect(kirim); },
		lapis(/** @type {number} */ t, /** @type {number[]} */ n, /** @type {number} */ l, v = 1) { const s = saring('lowpass', 900), a = k.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.05 * v, t + l * 0.4); a.gain.linearRampToValueAtTime(0, t + l + 0.4); for (const m of n) for (const d of [-7, 7]) osil('sawtooth', hz(m), t, l + 0.5, d).connect(s); s.connect(a); a.connect(pompa); a.connect(kirim); },
		desir(/** @type {number} */ t, l = 0.45, v = 1) { const s = saring('bandpass', 500, 1.1), a = k.createGain(), p = k.createStereoPanner(), t0 = Math.max(0, t - l * 0.55); s.frequency.setValueAtTime(400, t0); s.frequency.exponentialRampToValueAtTime(5200, t0 + l * 0.6); s.frequency.exponentialRampToValueAtTime(900, t0 + l); a.gain.setValueAtTime(0.0001, t0); a.gain.exponentialRampToValueAtTime(0.34 * v, t0 + l * 0.55); a.gain.exponentialRampToValueAtTime(0.0001, t0 + l); p.pan.setValueAtTime(-0.6, t0); p.pan.linearRampToValueAtTime(0.6, t0 + l); desis(t0, l).connect(s).connect(a).connect(p).connect(utama); },
		naik(/** @type {number} */ t, /** @type {number} */ l, v = 1) { const s = saring('highpass', 300), a = k.createGain(); s.frequency.setValueAtTime(300, t); s.frequency.exponentialRampToValueAtTime(7000, t + l); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(0.09 * v, t + l); a.gain.linearRampToValueAtTime(0.0001, t + l + 0.02); desis(t, l + 0.05).connect(s).connect(a).connect(utama); },
		hentak(/** @type {number} */ t, v = 1) { const o = osil('sine', 120, t, 1.3); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.35); o.connect(amplop(t, 0.9 * v, 0.002, 0.95)).connect(utama); const a = amplop(t, 0.4 * v, 0.001, 0.4); desis(t, 0.6).connect(saring('lowpass', 1800)).connect(a); a.connect(utama); a.connect(kirim); },
		letup(/** @type {number} */ t, v = 1) { const o = osil('sine', 380, t, 0.12); o.frequency.setValueAtTime(380, t); o.frequency.exponentialRampToValueAtTime(1150, t + 0.05); o.connect(amplop(t, 0.24 * v, 0.002, 0.07)).connect(utama); },
		denting(/** @type {number} */ t, v = 1) { [1568, 2349, 3136].forEach((f, i) => { const a = amplop(t + i * 0.05, 0.075 * v, 0.002, 0.7); osil('sine', f, t + i * 0.05, 0.8).connect(a); a.connect(utama); a.connect(kirim); }); },
		klik(/** @type {number} */ t, v = 1) { desis(t, 0.02).connect(saring('bandpass', 3200, 3)).connect(amplop(t, 0.5 * v, 0.0005, 0.012)).connect(utama); }
	};
}
/** Lagu utuh untuk satu gaya, sepanjang filmnya. @param {import('./gerak.js').Gaya} gaya @param {number} [benih] mengubah nada dasar dan urutan akor @returns {Promise<AudioBuffer>} */
export async function buatLagu(gaya, benih = 1) {
	const jd = jadwal(gaya), b = GAYA[gaya].bingkai / FPS, akhir = jd[jd.length - 1], lama = akhir.mulai + akhir.lama, k = new OfflineAudioContext(2, Math.ceil(lama * SR), SR), a = alat(k, benih * 7919 + 17), n = Math.round(lama / b), nada = [0, 2, -2, 3, -3][benih % 5], di = (/** @type {number} */ i) => jd.findIndex((x) => i * b < x.mulai + x.lama - 1e-6);
	if (gaya === 'berani') {
		const akar = [[45, 45, 41, 43], [45, 48, 43, 41]][benih % 2].map((x) => x + nada), muncul = jd[1].mulai; a.naik(b, 3 * b, 0.9);
		for (let i = 0; i < n; i++) {
			const t = i * b, s = di(i), m = akar[Math.floor(i / 4) % 4], tutup = i >= n - 4;
			if (s === 0) { a.hentak(t, 0.55 + i * 0.08); a.tusuk(t, [m + 24, m + 27, m + 31], 0.16, 0.9); if (i === 3) for (let j = 0; j < 4; j++) a.tepuk(t + (j * b) / 4, 0.35 + j * 0.15); continue; }
			if (i === n - 1) continue; if (i === n - 2) { a.kick(t); a.bas(t, m, 0.5); a.tusuk(t, [m + 24, m + 27, m + 31, m + 36], 0.8, 1.2); continue; }
			a.kick(t); if (i % 2) a.tepuk(t, 0.85); a.simbal(t + b / 2, 1.1, 0.11, 0.1); if (s !== 2) for (const j of [0.25, 0.75]) a.simbal(t + j * b, 0.5, 0.025, -0.25);
			a.bas(t + b / 2, m, b * 0.42, 1, s === 2 ? 420 : 760); if (i % 4 === 3) a.bas(t + b * 0.75, m + 12, b * 0.2, 0.8, 900); if (!tutup || i % 2 === 0) { if (i % 4 === 0) a.tusuk(t + b * 0.75, [m + 24, m + 27, m + 31], 0.2, 0.95, s === 2 ? 1400 : 2900); if (i % 4 === 2) a.tusuk(t + b * 0.25, [m + 24, m + 27, m + 34], 0.2, 0.8, s === 2 ? 1400 : 2900); }
		}
		a.hentak(muncul + 0.5, 0.75); a.klik(akhir.mulai + b * 5);
	} else if (gaya === 'elegan') {
		const akor = [[50, 57, 61, 64, 66], [47, 54, 57, 61, 64], [43, 50, 54, 57, 62], [45, 52, 55, 59, 64]].map((x) => x.map((y) => y + nada)); if (benih % 2) akor.push(/** @type {number[]} */ (akor.shift()));
		for (let i = 0; i < n; i++) {
			const t = i * b, s = di(i), x = akor[Math.floor(i / 2) % 4]; if (i % 2 === 0) { a.piano(t, x.slice(1), b * 2.6, 0.95); a.lapis(t, x.slice(1, 4), b * 2, s ? 1 : 0.6); } if (s === 0) { if (i === 2) a.naik(t, b * 2, 0.35); continue; } if (i >= n - 1) continue;
			if (i % 2 === 0) { a.kick(t, 0.75, true); a.bas(t, x[0] - 12, b * 1.1, 0.55, 260); } else { a.jentik(t, 0.75); if (i % 4 === 3) a.kick(t + b * 0.5, 0.5, true); } for (const j of [0, 0.5]) a.simbal(t + j * b + (j ? 0.018 : 0), j ? 0.55 : 0.3, 0.05, 0.3); if (i % 4 === 1) a.piano(t + b * 0.5, [x[4] + 12], b * 1.6, 0.6); if (i % 4 === 3) a.piano(t + b * 0.5, [x[3] + 12], b * 1.4, 0.5);
		}
		a.denting(jd[1].mulai + 1.4, 0.7);
	} else {
		const akor = [[48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 62, 67, 71]].map((x) => x.map((y) => y + nada)), riff = [[0, 0, 0.9], [0.5, 2, 0.6], [0.75, 1, 0.7], [1.25, 2, 0.8], [1.5, 3, 0.9], [2, 2, 0.8], [2.5, 1, 0.6], [2.75, 2, 0.7], [3.25, 3, 0.8], [3.5, 2, 0.6]]; if (benih % 2) akor.push(/** @type {number[]} */ (akor.shift()));
		for (let i = 0; i < n; i++) {
			const t = i * b, s = di(i), x = akor[Math.floor(i / 4) % 4]; if (i === n - 1) { a.tusuk(t, x.slice(1), 0.5, 0.9, 2000); a.kick(t, 0.8); a.bilah(t, x[3] + 12, 1); continue; }
			if (s === 0) { a.letup(t + 0.03, 1.1); a.tepuk(t, i % 2 ? 0.7 : 0.35); } else { a.kick(t, 0.85); if (i % 2) a.tepuk(t, 0.75); a.simbal(t + b / 2, 0.9, 0.05, 0.2); a.simbal(t + b * 0.75, 0.45, 0.02, -0.2); a.bas(t, x[0], b * 0.4, 0.8, 520); a.bas(t + b * 0.75, x[0] + (i % 2 ? 7 : 12), b * 0.2, 0.55, 520); a.tusuk(t + b / 2, x.slice(1), 0.12, 0.7, 2300); }
			for (const [d, j, v] of riff) if (Math.floor(d) === i % 4) a.bilah(t + (d % 1) * b, x[j] + 12, v * (s ? 1 : 0.8), j % 2 ? 0.3 : -0.3);
		}
		a.naik(b * 2, b * 2, 0.5); a.letup(jd[1].mulai + 0.2, 1.2); a.denting(akhir.mulai + b * 2, 1); a.klik(akhir.mulai + b * 5);
	}
	for (const [i, x] of jd.entries()) if (i && x.a.alih) a.desir(x.mulai + 0.2, gaya === 'elegan' ? 0.9 : 0.42, gaya === 'elegan' ? 0.3 : 0.85);
	const h = await k.startRendering(), kiri = h.getChannelData(0), kanan = h.getChannelData(1); let jumlah = 0, puncak = 0; for (let i = 0; i < kiri.length; i++) { jumlah += kiri[i] ** 2 + kanan[i] ** 2; puncak = Math.max(puncak, Math.abs(kiri[i]), Math.abs(kanan[i])); }
	// Diratakan ke keras yang lazim untuk media sosial, puncaknya dibulatkan halus supaya tidak pecah
	const g = Math.min(0.165 / Math.max(1e-6, Math.sqrt(jumlah / kiri.length / 2)), 2.2 / Math.max(1e-6, puncak)), usai = Math.floor(SR * 0.35); for (const d of [kiri, kanan]) for (let i = 0; i < d.length; i++) { const v = d[i] * g, w = Math.abs(v) < 0.6 ? v : Math.sign(v) * (0.6 + 0.35 * Math.tanh((Math.abs(v) - 0.6) / 0.35)); d[i] = w * Math.min(1, (d.length - i) / usai); }
	return h;
}
