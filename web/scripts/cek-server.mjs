/**
 * Periksa pengaturan sebelum Bizgrow dinyalakan di VPS. Dipanggil `make cek` dan `make prod`, di dalam container app,
 * jadi yang diperiksa persis yang akan dilihat aplikasi. Hanya membaca, dan tidak pernah menampilkan isi rahasia.
 */
import mysql from 'mysql2/promise';

const e = process.env;
let gagal = 0;
const ok = (t) => console.log(`  ✅ ${t}`);
const ingat = (t) => console.log(`  ⚠️  ${t}`);
const salah = (t) => {
	gagal++;
	console.log(`  ❌ ${t}`);
};
const contoh = (v) => /domainkamu|USER:PASSWORD|NAMA_DATABASE|your-|xxxx/i.test(v);

const WAJIB = {
	DOMAIN: 4,
	ORIGIN: 9,
	DATABASE_URL: 12,
	AUTH_SECRET: 16,
	ENCRYPTION_KEY: 32,
	SOCKET_API_KEY: 32,
	UPSTASH_REDIS_REST_URL: 8,
	UPSTASH_REDIS_REST_TOKEN: 1
};

console.log('Pengaturan');
for (const [nama, min] of Object.entries(WAJIB)) {
	const v = (e[nama] || '').trim();
	if (!v) salah(`${nama} belum diisi`);
	else if (contoh(v)) salah(`${nama} masih berisi contoh`);
	else if (v.length < min) salah(`${nama} terlalu pendek (minimal ${min} karakter)`);
	else ok(nama);
}
if (e.DOMAIN && e.ORIGIN && e.ORIGIN !== `https://${e.DOMAIN}`) salah('ORIGIN harus persis https:// diikuti isi DOMAIN, tanpa garis miring di akhir');
if (!e.PUBLIC_SOCKET_URL) ingat('PUBLIC_SOCKET_URL kosong: realtime di aplikasi HP mati');
else if (e.ORIGIN && e.PUBLIC_SOCKET_URL !== e.ORIGIN) ingat('PUBLIC_SOCKET_URL berbeda dari ORIGIN. Untuk Docker ini biasanya sama');
if (!e.EMAIL_SERTIFIKAT) ingat('EMAIL_SERTIFIKAT kosong: HTTPS memakai sertifikat sementara');
if (!e.RESEND_API_KEY) ingat('RESEND_API_KEY kosong: email lupa password tidak terkirim');
const r2 = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL'].every((k) => e[k]);
if (!r2 && !(e.SUPABASE_URL && e.SUPABASE_SERVICE_KEY)) ingat('R2 dan Supabase kosong: foto baru disimpan di VPS ini');

// Pesan asli mysql2 bisa memuat nama user, jadi hanya kodenya yang diterjemahkan
const ARTI = {
	ER_ACCESS_DENIED_ERROR: 'user atau password salah, atau user itu tidak boleh masuk dari container',
	ER_DBACCESS_DENIED_ERROR: 'user tidak punya hak ke database itu',
	ER_BAD_DB_ERROR: 'nama database tidak ada',
	ER_HOST_NOT_PRIVILEGED: 'MySQL menolak sambungan dari container',
	ECONNREFUSED: 'MySQL tidak menerima sambungan. Periksa bind-address',
	ETIMEDOUT: 'tidak dijawab. Kemungkinan tertahan firewall',
	ENOTFOUND: 'alamat tidak ditemukan',
	ERR_INVALID_URL: 'format DATABASE_URL salah. Karakter khusus di password harus dikodekan (@ jadi %40)'
};

async function cekDatabase(url) {
	if (/^(localhost|127\.0\.0\.1|\[?::1\]?)$/.test(new URL(url).hostname)) {
		return salah('Alamat database "localhost" berarti container itu sendiri. Pakai host.docker.internal');
	}
	const ssl = url.includes('tidbcloud') || url.includes('ssl=');
	const mulai = Date.now();
	const db = await mysql.createConnection({ uri: url, connectTimeout: 8000, ...(ssl ? { ssl: { rejectUnauthorized: true } } : {}) });
	try {
		const [[v]] = await db.query('SELECT VERSION() AS v');
		ok(`Tersambung ke MySQL ${v.v} (${Date.now() - mulai} ms)`);
		const [[t]] = await db.query(
			"SELECT COUNT(*) AS n, COALESCE(SUM(table_name IN ('users','unit_bisnis','products','transaksi')),0) AS inti FROM information_schema.tables WHERE table_schema = DATABASE()"
		);
		if (Number(t.inti) < 4) return salah(`Tabel Bizgrow tidak lengkap di database ini (ada ${t.n} tabel). Periksa nama database, atau pulihkan backup dulu`);
		const [[u]] = await db.query('SELECT COUNT(*) AS n FROM users');
		(Number(u.n) ? ok : ingat)(`${t.n} tabel, ${u.n} pengguna`);
	} finally {
		await db.end();
	}
}

console.log('Database');
if (!e.DATABASE_URL || contoh(e.DATABASE_URL)) ingat('dilewati');
else await cekDatabase(e.DATABASE_URL).catch((err) => salah(`Tidak bisa tersambung: ${ARTI[err.code] || err.code || 'galat tak dikenal'}`));

console.log('Redis');
if (!e.UPSTASH_REDIS_REST_URL || !e.UPSTASH_REDIS_REST_TOKEN || contoh(e.UPSTASH_REDIS_REST_URL)) ingat('dilewati');
else {
	try {
		const r = await fetch(e.UPSTASH_REDIS_REST_URL, {
			method: 'POST',
			headers: { Authorization: `Bearer ${e.UPSTASH_REDIS_REST_TOKEN}`, 'Content-Type': 'application/json' },
			body: '["PING"]',
			signal: AbortSignal.timeout(8000)
		});
		if (r.ok) ok('Tersambung');
		else salah(`Ditolak (${r.status}). Periksa token`);
	} catch {
		salah('Tidak bisa dihubungi');
	}
}

console.log(gagal ? `\n${gagal} hal harus dibereskan dulu.` : '\nSiap dinyalakan.');
process.exit(gagal ? 1 : 0);
