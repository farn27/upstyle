import { defineConfig } from '@playwright/test';

/**
 * Tes di browser sungguhan terhadap build produksi. Cara menjalankannya ada di e2e/README.md.
 * DATABASE_URL harus database khusus tes, jadi namanya wajib berakhiran _ci atau _test.
 */
const DB = process.env.DATABASE_URL || 'mysql://root:tes@127.0.0.1:3306/bizgrow_ci';
if (!/_(ci|test)$/.test(new URL(DB).pathname)) throw new Error('DATABASE_URL untuk tes harus berakhiran _ci atau _test');
process.env.DATABASE_URL = DB;

const PORT = 5190;
const REST = 8179;
const ALAMAT = `http://localhost:${PORT}`;
const KUNCI = 'hanya-untuk-tes-hanya-untuk-tes-';

export default defineConfig({
	testDir: 'e2e',
	testMatch: '*.e2e.js',
	timeout: 45_000,
	retries: process.env.CI ? 1 : 0,
	workers: 2,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	use: { baseURL: ALAMAT, locale: 'id-ID', timezoneId: 'Asia/Jakarta', viewport: { width: 1366, height: 820 }, launchOptions: { executablePath: process.env.CHROMIUM || undefined }, trace: 'off', screenshot: 'only-on-failure' },
	webServer: [
		{ command: 'node e2e/redis-rest.mjs', port: REST, env: { PORT: String(REST), REDIS_PORT: process.env.REDIS_PORT || '6379' } },
		{
			command: 'node build',
			url: `${ALAMAT}/auth/login`,
			timeout: 60_000,
			env: {
				NODE_ENV: 'production', PORT: String(PORT), ORIGIN: ALAMAT, BODY_SIZE_LIMIT: '12M', DATABASE_URL: DB,
				UPSTASH_REDIS_REST_URL: `http://127.0.0.1:${REST}`, UPSTASH_REDIS_REST_TOKEN: 'tes', AUTH_SECRET: KUNCI, ENCRYPTION_KEY: KUNCI,
				NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost'
			}
		}
	]
});
