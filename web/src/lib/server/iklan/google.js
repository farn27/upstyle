/** Google Ads API v25 (REST). Kontraknya dicocokkan dengan dokumen discovery resmi. */
import { env } from '$env/dynamic/private';
import { galat, panggil } from './panggil.js';

const dasar = () => (env.GOOGLE_ADS_URL || 'https://googleads.googleapis.com/v25').replace(/\/$/, '');
const alamatToken = () => env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';

/** @param {any} isi @param {number} status @returns {{ jenis: import('./panggil.js').JenisGalat, pesan?: string } | null} */
export function bacaGalat(isi, status) {
	const e = isi.error;
	if (!e) return null;
	if (typeof e === 'string') return { jenis: e === 'invalid_grant' || e === 'invalid_client' ? 'token' : 'tolak', pesan: isi.error_description }; // galat OAuth
	const rinci = (e.details || []).flatMap((/** @type {any} */ d) => d.errors || [])[0];
	const jenis = Object.keys(rinci?.errorCode || {})[0];
	if (status === 401 || jenis === 'authenticationError') return { jenis: 'token' };
	if (status === 429 || jenis === 'quotaError') return { jenis: 'batas' };
	if (status === 403 || jenis === 'authorizationError') return { jenis: 'izin' };
	if (status >= 500) return { jenis: 'ragu' };
	return { jenis: 'tolak', pesan: rinci?.message || e.message };
}
/** @param {{ token: string, induk?: string }} k @param {string} jalur @param {any} [json] */
const minta = (k, jalur, json) => panggil(`${dasar()}/${jalur}`, { json, galat: bacaGalat, batas: 30000, kepala: { authorization: `Bearer ${k.token}`, ...(env.GOOGLE_ADS_DEVELOPER_TOKEN ? { 'developer-token': env.GOOGLE_ADS_DEVELOPER_TOKEN } : {}), ...(k.induk ? { 'login-customer-id': k.induk } : {}) } });
/** @param {{ token: string, induk?: string }} k @param {string} akun @param {string} query */
async function cari(k, akun, query) {
	const hasil = [];
	let pageToken = '';
	for (let i = 0; i < 40; i++) {
		const r = await minta(k, `customers/${akun}/googleAds:search`, { query, ...(pageToken ? { pageToken } : {}) });
		hasil.push(...(r.results || []));
		pageToken = r.nextPageToken || '';
		if (!pageToken) return hasil;
	}
	throw galat('tolak', 'datanya terlalu banyak untuk dibaca sekaligus');
}
const akunDari = (/** @type {any} */ c, /** @type {string} */ induk) => ({ id: String(c.id), nama: String(c.descriptiveName || c.id), mata: String(c.currencyCode || ''), zona: String(c.timeZone || ''), induk, aktif: !c.status || c.status === 'ENABLED' });

/** @type {import('./platform.js').Adapter} */
export const google = {
	siap: () => Boolean(env.GOOGLE_ADS_CLIENT_ID && env.GOOGLE_ADS_CLIENT_SECRET),
	alamatIzin: ({ state, balik }) => `${env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth'}?${new URLSearchParams({ client_id: String(env.GOOGLE_ADS_CLIENT_ID), redirect_uri: balik, state, response_type: 'code', access_type: 'offline', prompt: 'consent', scope: 'https://www.googleapis.com/auth/adwords' })}`,
	async tukarKode({ kode, balik }) {
		const r = await panggil(alamatToken(), { form: { client_id: String(env.GOOGLE_ADS_CLIENT_ID), client_secret: String(env.GOOGLE_ADS_CLIENT_SECRET), grant_type: 'authorization_code', code: kode, redirect_uri: balik }, galat: bacaGalat });
		if (!r.refresh_token) throw galat('token');
		return { token: String(r.access_token), segar: String(r.refresh_token), habis: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
	},
	async segarkan(segar) {
		const r = await panggil(alamatToken(), { form: { client_id: String(env.GOOGLE_ADS_CLIENT_ID), client_secret: String(env.GOOGLE_ADS_CLIENT_SECRET), grant_type: 'refresh_token', refresh_token: segar }, galat: bacaGalat });
		return { token: String(r.access_token), habis: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
	},
	async daftarAkun(token) {
		const nama = ((await minta({ token }, 'customers:listAccessibleCustomers')).resourceNames || []).map((/** @type {string} */ n) => n.replace('customers/', '')).filter((/** @type {string} */ x) => /^\d+$/.test(x)).slice(0, 20);
		const hasil = new Map();
		for (const id of nama) {
			try {
				const c = (await cari({ token, induk: id }, id, 'SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.time_zone, customer.manager, customer.status FROM customer LIMIT 1'))[0]?.customer;
				if (!c) continue;
				if (!c.manager) { hasil.set(String(c.id), akunDari(c, '')); continue; }
				for (const r of await cari({ token, induk: id }, id, 'SELECT customer_client.id, customer_client.descriptive_name, customer_client.currency_code, customer_client.time_zone, customer_client.status FROM customer_client WHERE customer_client.manager = FALSE LIMIT 200')) if (r.customerClient && !hasil.has(String(r.customerClient.id))) hasil.set(String(r.customerClient.id), akunDari(r.customerClient, id));
			} catch (e) { if (/** @type {any} */ (e).jenis !== 'izin' && /** @type {any} */ (e).jenis !== 'tolak') throw e; } // akun yang sudah ditutup dilewati
		}
		return [...hasil.values()];
	},
	async kampanye(k) {
		return (await cari(k, k.akun, "SELECT campaign.id, campaign.name, campaign.status, campaign.primary_status, campaign.advertising_channel_type, campaign_budget.resource_name, campaign_budget.amount_micros, campaign_budget.explicitly_shared, campaign_budget.period FROM campaign WHERE campaign.status != 'REMOVED'")).map((r) => {
			const c = r.campaign, b = r.campaignBudget || {}, harian = b.period !== 'CUSTOM_PERIOD' && Number(b.amountMicros) > 0;
			return { luarId: String(c.id), nama: String(c.name || c.id), status: /** @type {'AKTIF' | 'JEDA'} */ (c.status === 'ENABLED' ? 'AKTIF' : 'JEDA'), statusAsli: String(c.primaryStatus || c.status || ''), tujuan: String(c.advertisingChannelType || ''), anggaran: harian ? Number(b.amountMicros) / 1e6 : null, anggaranDi: /** @type {'kampanye' | 'total' | 'banyak'} */ (!harian ? 'total' : b.explicitlyShared ? 'banyak' : 'kampanye'), anggaranRef: harian && !b.explicitlyShared ? String(b.resourceName) : '' };
		});
	},
	async harian(k, dari, sampai) {
		return (await cari(k, k.akun, `SELECT campaign.id, segments.date, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value FROM campaign WHERE segments.date BETWEEN '${dari}' AND '${sampai}'`)).map((r) => ({ luarId: String(r.campaign.id), tanggal: String(r.segments.date), biaya: (Number(r.metrics?.costMicros) || 0) / 1e6, tayang: Number(r.metrics?.impressions) || 0, klik: Number(r.metrics?.clicks) || 0, konversi: Number(r.metrics?.conversions) || 0, nilai: Number(r.metrics?.conversionsValue) || 0 }));
	},
	async ubahStatus(k, c, aktif) { await minta(k, `customers/${k.akun}/campaigns:mutate`, { operations: [{ updateMask: 'status', update: { resourceName: `customers/${k.akun}/campaigns/${c.luarId}`, status: aktif ? 'ENABLED' : 'PAUSED' } }] }); },
	async ubahAnggaran(k, c, nilai) { await minta(k, `customers/${k.akun}/campaignBudgets:mutate`, { operations: [{ updateMask: 'amount_micros', update: { resourceName: c.anggaranRef, amountMicros: String(Math.round(nilai * 1e6)) } }] }); }
};
