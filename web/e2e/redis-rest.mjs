/**
 * Pengganti Upstash (Redis lewat HTTP) untuk tes: meneruskan perintah ke redis-server biasa.
 * Hanya untuk tes lokal dan CI. Jalankan: PORT=8179 REDIS_PORT=6379 node e2e/redis-rest.mjs
 */
import http from 'node:http';
import net from 'node:net';

const sambungan = net.connect(Number(process.env.REDIS_PORT || 6379), process.env.REDIS_HOST || '127.0.0.1');
let sisa = Buffer.alloc(0);
/** @type {((isi: any) => void)[]} */
const antre = [];

/** Satu balasan RESP mulai posisi `o`, atau null bila datanya belum lengkap. @param {number} o @returns {[any, number] | null} */
function baca(o) {
	const n = sisa.indexOf('\r\n', o);
	if (n < 0) return null;
	const jenis = String.fromCharCode(sisa[o]);
	const isi = sisa.toString('utf8', o + 1, n);
	let p = n + 2;
	if (jenis === '+') return [isi, p];
	if (jenis === '-') return [{ galat: isi }, p];
	if (jenis === ':') return [Number(isi), p];
	const panjang = Number(isi);
	if (panjang < 0) return [null, p];
	if (jenis === '$') return sisa.length < p + panjang + 2 ? null : [{ teks: sisa.toString('utf8', p, p + panjang) }, p + panjang + 2];
	const daftar = [];
	for (let i = 0; i < panjang; i++) {
		const r = baca(p);
		if (!r) return null;
		daftar.push(r[0]);
		p = r[1];
	}
	return [daftar, p];
}
sambungan.on('data', (d) => {
	sisa = Buffer.concat([sisa, /** @type {Buffer} */ (d)]);
	let r;
	while (sisa.length && (r = baca(0))) {
		sisa = sisa.subarray(r[1]);
		antre.shift()?.(r[0]);
	}
});

/** @param {any[]} perintah @returns {Promise<any>} */
const kirim = (perintah) =>
	new Promise((selesai) => {
		antre.push(selesai);
		const isi = perintah.map((x) => {
			const s = typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x);
			return `$${Buffer.byteLength(s)}\r\n${s}\r\n`;
		});
		sambungan.write(`*${perintah.length}\r\n${isi.join('')}`);
	});

/** @param {any} v @param {boolean} base64 @returns {any} */
function ubah(v, base64) {
	if (Array.isArray(v)) return v.map((x) => ubah(x, base64));
	if (v?.teks === undefined) return v;
	return base64 ? Buffer.from(v.teks).toString('base64') : v.teks;
}

http.createServer((req, res) => {
	let badan = '';
	req.on('data', (d) => (badan += d)).on('end', async () => {
		const base64 = req.headers['upstash-encoding'] === 'base64';
		const jalankan = async (/** @type {any[]} */ x) => {
			const v = await kirim(x);
			return v?.galat ? { error: v.galat } : { result: ubah(v, base64) };
		};
		const p = JSON.parse(badan || '["PING"]');
		const hasil = Array.isArray(p[0]) ? await Promise.all(p.map(jalankan)) : await jalankan(p);
		res.setHeader('content-type', 'application/json');
		res.end(JSON.stringify(hasil));
	});
}).listen(Number(process.env.PORT || 8179), '127.0.0.1');
