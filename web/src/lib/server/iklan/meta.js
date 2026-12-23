/** Meta (Facebook & Instagram) Marketing API. Kontraknya dicocokkan dengan facebook-nodejs-business-sdk resmi v27. */
import crypto from 'crypto';
import { env } from '$env/dynamic/private';
import { galat, panggil } from './panggil.js';

const VERSI = 'v27.0';
const dasar = () => `${(env.META_GRAPH_URL || 'https://graph.facebook.com').replace(/\/$/, '')}/${VERSI}`;
const bukti = (/** @type {string} */ token) => crypto.createHmac('sha256', env.META_APP_SECRET || '').update(token).digest('hex');

/** @param {any} isi @param {number} status @returns {{ jenis: import('./panggil.js').JenisGalat, pesan?: string } | null} */
export function bacaGalat(isi, status) {
	const e = isi.error;
	if (!e) return null;
	const kode = Number(e.code), pesan = e.error_user_msg || e.error_user_title || e.message;
	if (kode === 190 || kode === 102) return { jenis: 'token' };
	if ([4, 17, 32, 613].includes(kode) || (kode >= 80000 && kode < 80015)) return { jenis: 'batas' };
	if (kode === 10 || (kode >= 200 && kode < 300)) return { jenis: 'izin' };
	if (e.is_transient || kode === 1 || kode === 2 || status >= 500) return { jenis: 'ragu' };
	return { jenis: 'tolak', pesan };
}
/** @param {string} token @param {string} jalur @param {Record<string, any>} [q] @param {{ metode?: string, json?: any, batas?: number }} [o] */
function minta(token, jalur, q = {}, o = {}) {
	const p = new URLSearchParams(Object.entries(q).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
	p.set('appsecret_proof', bukti(token));
	return panggil(`${dasar()}/${jalur}?${p}`, { ...o, kepala: { authorization: `Bearer ${token}` }, galat: bacaGalat });
}
/** Semua halaman hasil; penanda halaman dipakai sendiri karena alamat "next" dari Meta memuat token. @param {string} token @param {string} jalur @param {Record<string, any>} q */
async function semua(token, jalur, q, maks = 40) {
	const hasil = [];
	let after = '';
	for (let i = 0; i < maks; i++) {
		const r = await minta(token, jalur, after ? { ...q, after } : q);
		hasil.push(...(Array.isArray(r.data) ? r.data : []));
		after = r.paging?.next ? String(r.paging?.cursors?.after || '') : '';
		if (!after) return hasil;
	}
	throw galat('tolak', 'datanya terlalu banyak untuk dibaca sekaligus');
}
const angkaAtau = (/** @type {any} */ v) => (v == null || v === '' ? null : Number(v));

/** @type {import('./platform.js').Adapter} */
export const meta = {
	siap: () => Boolean(env.META_APP_ID && env.META_APP_SECRET),
	alamatIzin: ({ state, balik }) => `${(env.META_DIALOG_URL || 'https://www.facebook.com').replace(/\/$/, '')}/${VERSI}/dialog/oauth?${new URLSearchParams({ client_id: String(env.META_APP_ID), redirect_uri: balik, state, response_type: 'code', scope: 'ads_management,ads_read,business_management,pages_show_list' })}`,
	async tukarKode({ kode, balik }) {
		const kunci = { client_id: String(env.META_APP_ID), client_secret: String(env.META_APP_SECRET) };
		const a = await panggil(`${dasar()}/oauth/access_token`, { form: { ...kunci, redirect_uri: balik, code: kode }, galat: bacaGalat });
		// Token awal hanya berlaku beberapa jam; ditukar dengan yang berlaku sekitar 60 hari
		const b = await panggil(`${dasar()}/oauth/access_token`, { form: { ...kunci, grant_type: 'fb_exchange_token', fb_exchange_token: String(a.access_token) }, galat: bacaGalat });
		return { token: String(b.access_token), segar: null, habis: b.expires_in ? Date.now() + Number(b.expires_in) * 1000 : null };
	},
	async daftarAkun(token) {
		return (await semua(token, 'me/adaccounts', { fields: 'account_id,name,currency,timezone_name,account_status', limit: '100' }, 5)).map((a) => ({ id: String(a.account_id), nama: String(a.name || a.account_id), mata: String(a.currency || ''), zona: String(a.timezone_name || ''), induk: '', aktif: Number(a.account_status) === 1 }));
	},
	async kampanye(k) {
		const d = await semua(k.token, `act_${k.akun}/campaigns`, { fields: 'id,name,objective,status,effective_status,daily_budget,lifetime_budget,adsets.limit(50){id,status,daily_budget,lifetime_budget}', effective_status: ['ACTIVE', 'PAUSED', 'IN_PROCESS', 'WITH_ISSUES'], limit: '100' });
		return d.map((c) => {
			const set = (c.adsets?.data || []).filter((/** @type {any} */ s) => s.status === 'ACTIVE' || s.status === 'PAUSED');
			const harian = angkaAtau(c.daily_budget), dasarnya = { luarId: String(c.id), nama: String(c.name || c.id), status: /** @type {'AKTIF' | 'JEDA'} */ (c.status === 'ACTIVE' ? 'AKTIF' : 'JEDA'), statusAsli: String(c.effective_status || c.status || ''), tujuan: String(c.objective || '').replace('OUTCOME_', '') };
			if (harian) return { ...dasarnya, anggaran: harian, anggaranDi: /** @type {const} */ ('kampanye'), anggaranRef: String(c.id) };
			if (Number(c.lifetime_budget)) return { ...dasarnya, anggaran: null, anggaranDi: /** @type {const} */ ('total'), anggaranRef: '' };
			// Anggaran di set iklan: bisa diubah dari sini hanya bila set iklannya satu
			if (!c.adsets?.paging?.next && set.length === 1 && Number(set[0].daily_budget)) return { ...dasarnya, anggaran: Number(set[0].daily_budget), anggaranDi: /** @type {const} */ ('grup'), anggaranRef: String(set[0].id) };
			const tahu = !c.adsets?.paging?.next && set.length > 0 && set.every((/** @type {any} */ s) => Number(s.daily_budget));
			return { ...dasarnya, anggaran: tahu ? set.filter((/** @type {any} */ s) => s.status === 'ACTIVE').reduce((/** @type {number} */ n, /** @type {any} */ s) => n + Number(s.daily_budget), 0) || null : null, anggaranDi: /** @type {const} */ ('banyak'), anggaranRef: '' };
		});
	},
	async harian(k, dari, sampai) {
		const d = await semua(k.token, `act_${k.akun}/insights`, { level: 'campaign', time_increment: '1', time_range: { since: dari, until: sampai }, fields: 'campaign_id,spend,impressions,clicks,inline_link_clicks,actions,action_values', limit: '500' });
		// omni_purchase sudah mencakup purchase; keduanya tidak boleh dijumlah
		const beli = (/** @type {any} */ a) => { const n = (/** @type {string} */ t) => (Array.isArray(a) ? a : []).find((/** @type {any} */ x) => x.action_type === t)?.value; return Number(n('omni_purchase') ?? n('purchase') ?? 0); };
		return d.map((r) => ({ luarId: String(r.campaign_id), tanggal: String(r.date_start), biaya: Number(r.spend) || 0, tayang: Number(r.impressions) || 0, klik: Number(r.inline_link_clicks ?? r.clicks) || 0, konversi: beli(r.actions), nilai: beli(r.action_values) }));
	},
	async ubahStatus(k, c, aktif) { await minta(k.token, c.luarId, {}, { json: { status: aktif ? 'ACTIVE' : 'PAUSED' } }); },
	async ubahAnggaran(k, c, nilai) { await minta(k.token, c.anggaranRef, {}, { json: { daily_budget: nilai } }); }
};

/** Halaman Facebook yang boleh dipakai beriklan. @param {{ token: string, akun: string }} k */
export const halamanMeta = async (k) => (await semua(k.token, `act_${k.akun}/promote_pages`, { fields: 'id,name', limit: '100' }, 3)).map((h) => ({ id: String(h.id), nama: String(h.name || h.id) }));
/** Cari kota atau provinsi di Indonesia. @param {{ token: string }} k @param {string} q */
export const cariTempatMeta = async (k, q) => ((await minta(k.token, 'search', { type: 'adgeolocation', location_types: ['city', 'region'], country_code: 'ID', q, limit: '12' })).data || []).filter((/** @type {any} */ t) => ['city', 'region'].includes(t.type)).map((/** @type {any} */ t) => ({ kunci: String(t.key), jenis: String(t.type), nama: [t.name, t.region].filter(Boolean).join(', ').slice(0, 120) }));

/**
 * Buat kampanye, set iklan, materi, dan iklan. Semuanya DIJEDA: tidak ada uang yang keluar sebelum pemilik mengaktifkannya.
 * Bila satu langkah gagal, kampanye yang baru dibuat dihapus lagi supaya tidak meninggalkan sisa.
 * @param {{ token: string, akun: string }} k
 * @param {{ nama: string, anggaran: number, halamanId: string, tautan: string, teks: string, judul: string, deskripsi: string, tombol: string, gambar: Buffer, tempat: { kunci: string, jenis: string, radius?: number }[], umurMin: number, umurMax: number, kelamin: number[], akhir?: string }} d
 */
export async function buatIklanMeta(k, d) {
	const act = `act_${k.akun}`, kirim = (/** @type {string} */ jalur, /** @type {any} */ json, batas = 30000) => minta(k.token, jalur, {}, { json, batas });
	const g = await kirim(`${act}/adimages`, { bytes: d.gambar.toString('base64') }, 60000);
	const hash = /** @type {any} */ (Object.values(g.images || {})[0])?.hash;
	if (!hash) throw galat('tolak', 'gambar tidak diterima');
	const kampanye = String((await kirim(`${act}/campaigns`, { name: d.nama, objective: 'OUTCOME_TRAFFIC', status: 'PAUSED', special_ad_categories: [], daily_budget: d.anggaran, bid_strategy: 'LOWEST_COST_WITHOUT_CAP' })).id || '');
	if (!/^\d+$/.test(kampanye)) throw galat('sibuk');
	try {
		const kota = d.tempat.filter((t) => t.jenis === 'city'), daerah = d.tempat.filter((t) => t.jenis === 'region');
		const luas = d.umurMin <= 18 && d.umurMax >= 65 && !d.kelamin.length;
		const set = await kirim(`${act}/adsets`, {
			name: `${d.nama} - set 1`, campaign_id: kampanye, status: 'PAUSED', billing_event: 'IMPRESSIONS', optimization_goal: 'LINK_CLICKS', destination_type: 'WEBSITE', ...(d.akhir ? { end_time: d.akhir } : {}),
			targeting: {
				geo_locations: d.tempat.length ? { ...(kota.length ? { cities: kota.map((t) => ({ key: t.kunci, radius: t.radius || 17, distance_unit: 'kilometer' })) } : {}), ...(daerah.length ? { regions: daerah.map((t) => ({ key: t.kunci })) } : {}) } : { countries: ['ID'] },
				age_min: d.umurMin, age_max: d.umurMax, ...(d.kelamin.length ? { genders: d.kelamin } : {}), targeting_automation: { advantage_audience: luas ? 1 : 0 }
			}
		});
		const materi = await kirim(`${act}/adcreatives`, { name: `${d.nama} - materi`, object_story_spec: { page_id: d.halamanId, link_data: { link: d.tautan, message: d.teks, name: d.judul, ...(d.deskripsi ? { description: d.deskripsi } : {}), image_hash: hash, call_to_action: { type: d.tombol, value: { link: d.tautan } } } } });
		await kirim(`${act}/ads`, { name: `${d.nama} - iklan 1`, adset_id: String(set.id), creative: { creative_id: String(materi.id) }, status: 'PAUSED' });
		return { luarId: kampanye };
	} catch (e) {
		await minta(k.token, kampanye, {}, { metode: 'DELETE' }).catch(() => {});
		throw e;
	}
}
