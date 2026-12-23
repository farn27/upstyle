/** TikTok API for Business v1.3 (Marketing API). */
import { env } from '$env/dynamic/private';
import { galat, panggil } from './panggil.js';

const dasar = () => (env.TIKTOK_ADS_URL || 'https://business-api.tiktok.com/open_api/v1.3').replace(/\/$/, '');
/** Jawaban TikTok selalu HTTP 200; hasilnya di "code". @param {any} isi @param {number} status @returns {{ jenis: import('./panggil.js').JenisGalat, pesan?: string } | null} */
export function bacaGalat(isi, status) {
	const kode = Number(isi.code);
	if (kode === 0) return null;
	if (!Number.isFinite(kode)) return { jenis: status >= 500 ? 'sibuk' : 'tolak' };
	if ([40102, 40104, 40105].includes(kode)) return { jenis: 'token' };
	if (kode === 40100 || kode === 40133 || kode === 40016) return { jenis: 'batas' };
	if (kode === 40001) return { jenis: 'izin' };
	if (kode >= 50000) return { jenis: 'ragu' };
	return { jenis: 'tolak', pesan: isi.message };
}
/** @param {string} token @param {string} jalur @param {Record<string, any> | null} q @param {any} [json] */
async function minta(token, jalur, q, json) {
	const p = q ? `?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]))}` : '';
	return (await panggil(`${dasar()}/${jalur}/${p}`, { json, kepala: token ? { 'access-token': token } : {}, galat: bacaGalat })).data || {};
}
/** @param {string} token @param {string} jalur @param {Record<string, any>} q @param {number} ukuran */
async function semua(token, jalur, q, ukuran) {
	const hasil = [];
	for (let page = 1; page <= 40; page++) {
		const d = await minta(token, jalur, { ...q, page: String(page), page_size: String(ukuran) });
		hasil.push(...(Array.isArray(d.list) ? d.list : []));
		if (page >= (Number(d.page_info?.total_page) || 1)) return hasil;
	}
	throw galat('tolak', 'datanya terlalu banyak untuk dibaca sekaligus');
}
const hari = (/** @type {string} */ t, /** @type {number} */ n) => new Date(Date.parse(t) + n * 86400000).toISOString().slice(0, 10);

/** @type {import('./platform.js').Adapter} */
export const tiktok = {
	siap: () => Boolean(env.TIKTOK_ADS_APP_ID && env.TIKTOK_ADS_SECRET),
	alamatIzin: ({ state, balik }) => `${env.TIKTOK_AUTH_URL || 'https://business-api.tiktok.com/portal/auth'}?${new URLSearchParams({ app_id: String(env.TIKTOK_ADS_APP_ID), state, redirect_uri: balik })}`,
	async tukarKode({ kode }) {
		const d = await minta('', 'oauth2/access_token', null, { app_id: String(env.TIKTOK_ADS_APP_ID), secret: String(env.TIKTOK_ADS_SECRET), auth_code: kode });
		if (!d.access_token) throw galat('token');
		return { token: String(d.access_token), segar: null, habis: null };
	},
	async daftarAkun(token) {
		const id = ((await minta(token, 'oauth2/advertiser/get', { app_id: String(env.TIKTOK_ADS_APP_ID), secret: String(env.TIKTOK_ADS_SECRET) })).list || []).map((/** @type {any} */ a) => String(a.advertiser_id)).filter((/** @type {string} */ x) => /^\d+$/.test(x)).slice(0, 100);
		if (!id.length) return [];
		const d = await minta(token, 'advertiser/info', { advertiser_ids: id, fields: ['advertiser_id', 'name', 'currency', 'timezone', 'status'] });
		return (d.list || []).map((/** @type {any} */ a) => ({ id: String(a.advertiser_id), nama: String(a.name || a.advertiser_id), mata: String(a.currency || ''), zona: String(a.timezone || ''), induk: '', aktif: /ENABLE/.test(String(a.status || 'ENABLE')) }));
	},
	async kampanye(k) {
		return (await semua(k.token, 'campaign/get', { advertiser_id: k.akun }, 100)).filter((c) => c.operation_status !== 'DELETE' && !/DELETE/.test(String(c.secondary_status || ''))).map((c) => {
			const harian = /BUDGET_MODE_(DAY|DYNAMIC_DAILY_BUDGET)$/.test(String(c.budget_mode)) && Number(c.budget) > 0;
			return { luarId: String(c.campaign_id), nama: String(c.campaign_name || c.campaign_id), status: /** @type {'AKTIF' | 'JEDA'} */ (c.operation_status === 'ENABLE' ? 'AKTIF' : 'JEDA'), statusAsli: String(c.secondary_status || c.operation_status || ''), tujuan: String(c.objective_type || ''), anggaran: harian ? Number(c.budget) : null, anggaranDi: /** @type {'kampanye' | 'total' | 'banyak'} */ (harian ? 'kampanye' : c.budget_mode === 'BUDGET_MODE_TOTAL' ? 'total' : 'banyak'), anggaranRef: harian ? String(c.campaign_id) : '' };
		});
	},
	async harian(k, dari, sampai) {
		const hasil = [];
		// Laporan per hari dibatasi 30 hari sekali minta
		for (let a = dari; a <= sampai; a = hari(a, 30)) {
			const z = hari(a, 29) < sampai ? hari(a, 29) : sampai;
			const d = await semua(k.token, 'report/integrated/get', { advertiser_id: k.akun, report_type: 'BASIC', data_level: 'AUCTION_CAMPAIGN', dimensions: ['campaign_id', 'stat_time_day'], metrics: ['spend', 'impressions', 'clicks', 'conversion'], start_date: a, end_date: z }, 1000);
			hasil.push(...d.map((r) => ({ luarId: String(r.dimensions?.campaign_id), tanggal: String(r.dimensions?.stat_time_day || '').slice(0, 10), biaya: Number(r.metrics?.spend) || 0, tayang: Number(r.metrics?.impressions) || 0, klik: Number(r.metrics?.clicks) || 0, konversi: Number(r.metrics?.conversion) || 0, nilai: 0 })));
		}
		return hasil;
	},
	async ubahStatus(k, c, aktif) { await minta(k.token, 'campaign/status/update', null, { advertiser_id: k.akun, campaign_ids: [c.luarId], operation_status: aktif ? 'ENABLE' : 'DISABLE' }); },
	async ubahAnggaran(k, c, nilai) { await minta(k.token, 'campaign/update', null, { advertiser_id: k.akun, campaign_id: c.luarId, budget: nilai }); }
};
