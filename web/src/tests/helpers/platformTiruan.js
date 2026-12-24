/**
 * Tiruan Meta, TikTok, Google Ads, dan Gemini untuk pengujian. Bentuk permintaan dan jawabannya mengikuti SDK resmi masing-masing;
 * tiruan ini sengaja galak: permintaan yang bentuknya salah ditolak, bukan dimaafkan.
 */
import http from 'node:http';
import crypto from 'node:crypto';

export async function platformTiruan({ rahasiaMeta = 'rahasia-meta', port = 0 } = {}) {
	const T = {
		/** @type {any[]} */ catatan: [], /** @type {Record<string, any>} */ gangguan: {}, tokenMeta: 'EAAtoken-meta-panjang', tokenTiktok: 'tt-token', tokenGoogle: 'ya29.google', segarGoogle: '1//segar',
		/** @type {Record<string, any>} */ meta: {}, /** @type {Record<string, any>} */ metaSet: {}, /** @type {any[]} */ metaHarian: [], /** @type {any[]} */ metaBaru: [], /** @type {any} */ metaAkun: [{ account_id: '111', name: 'Akun Rupiah', currency: 'IDR', timezone_name: 'Asia/Jakarta', account_status: 1 }, { account_id: '222', name: 'Akun Dolar', currency: 'USD', timezone_name: 'Asia/Jakarta', account_status: 1 }, { account_id: '333', name: 'Akun Mati', currency: 'IDR', timezone_name: 'Asia/Jakarta', account_status: 2 }],
		/** @type {Record<string, any>} */ tiktok: {}, /** @type {any[]} */ tiktokHarian: [], /** @type {Record<string, any>} */ google: {}, /** @type {any[]} */ googleHarian: [],
		/** @type {string} */ gambar: '', /** @type {any} */ gemini: null, /** @type {any} */ video: { status: 'in_progress' }, /** @type {Buffer | null} */ isiVideo: null, /** @type {any} */ groq: null, /** Jawaban khusus menurut isi perintahnya. @type {{ lihat?: any, konsep?: any }} */ ai: {}, /** @type {string[]} */ gambarUrut: [], urut: 0, asal: ''
	};
	const server = http.createServer(async (q, s) => {
		const potong = []; for await (const c of q) potong.push(c);
		const teks = Buffer.concat(potong).toString(), u = new URL(String(q.url), 'http://x'), jenis = String(q.headers['content-type'] || '');
		const isi = jenis.includes('json') ? JSON.parse(teks || '{}') : Object.fromEntries(new URLSearchParams(teks));
		const kirim = (/** @type {number} */ st, /** @type {any} */ d) => { s.writeHead(st, { 'content-type': 'application/json' }); s.end(JSON.stringify(d)); };
		T.catatan.push({ metode: q.method, jalur: u.pathname, q: Object.fromEntries(u.searchParams), kepala: q.headers, isi });
		const g = Object.entries(T.gangguan).find(([k]) => `${q.method} ${u.pathname}`.includes(k));
		if (g) { const [k, v] = g; if (v.sekali) delete T.gangguan[k]; if (v.lakukan) v.lakukan(); if (v.putus) { q.socket.destroy(); return; } if (v.status) { kirim(v.status, v.isi); return; } }
		const p = u.pathname.split('/').filter(Boolean);
		if (p[0] === 'izin') { const b = new URL(String(u.searchParams.get('redirect_uri'))); b.searchParams.set('state', String(u.searchParams.get('state'))); b.searchParams.set(p[1] === 'tiktok' ? 'auth_code' : 'code', 'abc'); s.writeHead(302, { location: b.href }); return s.end(); } // pemilik akun menekan Setuju
		if (p[0] === 'meta') return meta(p.slice(2));
		if (p[0] === 'tiktok') return tiktok(p.slice(1).join('/'));
		if (p[0] === 'google') return google(p.slice(1).join('/'));
		if (p[0] === 'token') return isi.client_secret !== 'rahasia-google' ? kirim(401, { error: 'invalid_client' }) : isi.grant_type === 'refresh_token' ? (isi.refresh_token === T.segarGoogle ? kirim(200, { access_token: T.tokenGoogle, expires_in: 3600 }) : kirim(400, { error: 'invalid_grant', error_description: 'Token has been expired or revoked.' })) : kirim(200, { access_token: T.tokenGoogle, refresh_token: T.segarGoogle, expires_in: 3600 });
		if (p[0] === 'v1beta') return gemini(p.slice(1));
		if (p.at(-1) === 'completions') { const c = String(isi.messages?.[0]?.content), k = /fotografer produk/.test(c) ? 'lihat' : /satu paket iklan/.test(c) ? 'konsep' : ''; if (k) { const j = T.ai[/** @type {'lihat'} */ (k)]; return j ? kirim(200, { choices: [{ message: { content: JSON.stringify(j) } }], usage: {} }) : kirim(400, { error: { message: 'model tidak menerima image' } }); } }
		if (p.at(-1) === 'completions') return kirim(200, { choices: [{ message: { content: typeof T.groq === 'string' ? T.groq : JSON.stringify(T.groq) } }], usage: {} });
		if (p.at(-1) === 'models') return kirim(200, { data: [{ id: 'llama-3.3-70b-versatile' }, { id: 'openai/gpt-oss-120b' }, { id: 'openai/gpt-oss-20b' }] });
		return kirim(404, {});

		function meta(/** @type {string[]} */ j) {
			const salah = (/** @type {number} */ code, /** @type {string} */ message, st = 400) => kirim(st, { error: { message, code, type: 'OAuthException' } });
			if (j.join('/') === 'oauth/access_token') return isi.client_secret !== rahasiaMeta ? salah(1, 'secret') : kirim(200, isi.grant_type === 'fb_exchange_token' ? { access_token: T.tokenMeta, expires_in: 5184000 } : { access_token: 'EAAsebentar', expires_in: 3600 });
			const t = String(q.headers.authorization || '').replace('Bearer ', '');
			if (u.searchParams.has('access_token')) return salah(100, 'token di alamat');
			if (t !== T.tokenMeta) return salah(190, 'Error validating access token', 401);
			if (u.searchParams.get('appsecret_proof') !== crypto.createHmac('sha256', rahasiaMeta).update(t).digest('hex')) return salah(100, 'Invalid appsecret_proof');
			const hal = (/** @type {any[]} */ d, n = 2) => { const a = Number(u.searchParams.get('after') || 0), b = a + n; return kirim(200, { data: d.slice(a, b), ...(d.length ? { paging: { cursors: { after: String(b) }, ...(b < d.length ? { next: 'https://graph.facebook.com/x?access_token=RAHASIA' } : {}) } } : {}) }); };
			if (j.join('/') === 'me/adaccounts') return hal(T.metaAkun);
			if (j[0] === 'search') return kirim(200, { data: [{ key: '1059', name: 'Cirebon', type: 'city', region: 'West Java', country_code: 'ID' }, { key: '9', name: 'Lain', type: 'zip' }] });
			if (j[0] === 'act_111') {
				if (q.method === 'GET') {
					if (j[1] === 'campaigns') return hal(Object.values(T.meta).filter((c) => c.status !== 'DELETED').map((c) => ({ ...c, effective_status: c.status, ...(c.daily_budget ? { daily_budget: String(c.daily_budget) } : {}), adsets: { data: Object.values(T.metaSet).filter((x) => x.campaign_id === c.id).map((x) => ({ ...x, ...(x.daily_budget ? { daily_budget: String(x.daily_budget) } : {}) })) } })));
					if (j[1] === 'insights') { const r = JSON.parse(String(u.searchParams.get('time_range'))); return u.searchParams.get('level') !== 'campaign' || u.searchParams.get('time_increment') !== '1' ? salah(100, 'param') : hal(T.metaHarian.filter((h) => h.date_start >= r.since && h.date_start <= r.until), 500); }
					if (j[1] === 'promote_pages') return hal([{ id: '777', name: 'Halaman Toko' }]);
				}
				const id = String(9000 + T.metaBaru.length); T.metaBaru.push({ jenis: j[1], id, isi });
				if (j[1] === 'adimages') return isi.bytes ? kirim(200, { images: { bytes: { hash: 'hash123', url: 'x' } } }) : salah(100, 'bytes');
				if (j[1] === 'campaigns') { if (!Array.isArray(isi.special_ad_categories) || isi.status !== 'PAUSED') return salah(100, 'special_ad_categories'); T.meta[id] = { id, name: isi.name, objective: isi.objective, status: isi.status, daily_budget: isi.daily_budget }; return kirim(200, { id }); }
				if (j[1] === 'adsets') { if (!T.meta[isi.campaign_id] || isi.daily_budget || isi.targeting?.targeting_automation?.advantage_audience == null) return salah(100, 'adset'); T.metaSet[id] = { id, campaign_id: isi.campaign_id, status: isi.status }; return kirim(200, { id }); }
				if (j[1] === 'adcreatives') return isi.object_story_spec?.page_id === '777' && isi.object_story_spec.link_data?.image_hash === 'hash123' ? kirim(200, { id }) : salah(100, 'creative');
				if (j[1] === 'ads') return isi.creative?.creative_id && isi.status === 'PAUSED' ? kirim(200, { id }) : salah(100, 'ad');
			}
			const o = T.meta[j[0]] || T.metaSet[j[0]];
			if (!o) return salah(100, 'Object does not exist');
			if (q.method === 'DELETE') { o.status = 'DELETED'; return kirim(200, { success: true }); }
			if (isi.status) o.status = isi.status;
			if (isi.daily_budget != null) { if (!Number.isInteger(isi.daily_budget)) return salah(100, 'budget'); o.daily_budget = isi.daily_budget; }
			return kirim(200, { success: true });
		}
		function tiktok(/** @type {string} */ j) {
			const ok = (/** @type {any} */ data) => kirim(200, { code: 0, message: 'OK', request_id: 'r', data }), salah = (/** @type {number} */ code, /** @type {string} */ message) => kirim(200, { code, message, data: {} });
			if (j === 'oauth2/access_token') return isi.secret === 'rahasia-tiktok' && isi.auth_code ? ok({ access_token: T.tokenTiktok, advertiser_ids: ['555'], scope: [4] }) : salah(40002, 'secret');
			if (q.headers['access-token'] !== T.tokenTiktok) return salah(40105, 'Access token is incorrect or has been revoked.');
			if (j === 'oauth2/advertiser/get') return ok({ list: [{ advertiser_id: '555', advertiser_name: 'TT' }] });
			if (j === 'advertiser/info') return ok({ list: [{ advertiser_id: '555', name: 'Akun TikTok', currency: 'IDR', timezone: 'Asia/Jakarta', status: 'STATUS_ENABLE' }] });
			if (j === 'campaign/get') return ok({ list: Object.values(T.tiktok), page_info: { page: 1, total_page: 1 } });
			if (j === 'report/integrated/get') { const a = String(u.searchParams.get('start_date')), z = String(u.searchParams.get('end_date')); if ((Date.parse(z) - Date.parse(a)) / 864e5 > 29) return salah(40002, 'max 30 days'); JSON.parse(String(u.searchParams.get('dimensions'))); return ok({ list: T.tiktokHarian.filter((h) => h.dimensions.stat_time_day.slice(0, 10) >= a && h.dimensions.stat_time_day.slice(0, 10) <= z), page_info: { total_page: 1 } }); }
			if (j === 'campaign/status/update') { for (const x of isi.campaign_ids) T.tiktok[x].operation_status = isi.operation_status; return ok({}); }
			if (j === 'campaign/update') { T.tiktok[isi.campaign_id].budget = isi.budget; return ok({}); }
			return salah(40002, 'path');
		}
		function google(/** @type {string} */ j) {
			const salah = (/** @type {number} */ st, /** @type {any} */ errorCode, /** @type {string} */ message) => kirim(st, { error: { code: st, message: 'Request contains an invalid argument.', status: 'X', details: [{ '@type': 'type.googleapis.com/google.ads.googleads.v25.errors.GoogleAdsFailure', errors: [{ errorCode, message }] }] } });
			if (q.headers.authorization !== `Bearer ${T.tokenGoogle}`) return kirim(401, { error: { code: 401, message: 'x', status: 'UNAUTHENTICATED' } });
			if (j === 'customers:listAccessibleCustomers') return kirim(200, { resourceNames: ['customers/900', 'customers/901'] });
			if (j === 'customers/901/googleAds:search') return salah(403, { authorizationError: 'CUSTOMER_NOT_ENABLED' }, 'closed');
			if (j.endsWith('googleAds:search')) {
				if ('pageSize' in isi) return salah(400, { requestError: 'PAGE_SIZE_NOT_SUPPORTED' }, 'page size');
				if (/FROM customer LIMIT/.test(isi.query)) return kirim(200, { results: [{ customer: { id: '900', descriptiveName: 'Manajer', manager: true, status: 'ENABLED' } }] });
				if (/FROM customer_client/.test(isi.query)) return kirim(200, { results: [{ customerClient: { id: '910', descriptiveName: 'Akun Google', currencyCode: 'IDR', timeZone: 'Asia/Jakarta', status: 'ENABLED' } }] });
				if (q.headers['login-customer-id'] !== '900') return salah(403, { authorizationError: 'USER_PERMISSION_DENIED' }, 'no');
				if (/campaign_budget/.test(isi.query)) return kirim(200, { results: Object.values(T.google).map((c) => ({ campaign: { id: c.id, name: c.name, status: c.status, advertisingChannelType: 'SEARCH' }, campaignBudget: { resourceName: `customers/910/campaignBudgets/${c.id}`, amountMicros: String(c.budget * 1e6), explicitlyShared: Boolean(c.bersama), period: 'DAILY' } })) });
				const m = isi.query.match(/'(\d{4}-\d\d-\d\d)' AND '(\d{4}-\d\d-\d\d)'/); return kirim(200, { results: T.googleHarian.filter((h) => h.segments.date >= m[1] && h.segments.date <= m[2]) });
			}
			const o = isi.operations?.[0];
			if (j === 'customers/910/campaigns:mutate') { if (o.updateMask !== 'status') return salah(400, { fieldMaskError: 'X' }, 'mask'); T.google[o.update.resourceName.split('/').pop()].status = o.update.status; return kirim(200, { results: [{}] }); }
			if (j === 'customers/910/campaignBudgets:mutate') { if (o.updateMask !== 'amount_micros') return salah(400, { fieldMaskError: 'X' }, 'mask'); T.google[o.update.resourceName.split('/').pop()].budget = Number(o.update.amountMicros) / 1e6; return kirim(200, { results: [{}] }); }
			return kirim(404, { error: { message: 'x' } });
		}
		function gemini(/** @type {string[]} */ j) {
			if (q.headers['x-goog-api-key'] !== 'kunci-gemini') return kirim(403, { error: { code: 403, message: 'kunci' } });
			if (/:generateContent$/.test(j.join('/'))) return kirim(200, T.gemini ?? { candidates: [{ content: { parts: [{ text: 'ok' }, { inlineData: { mimeType: 'image/png', data: T.gambarUrut.length ? T.gambarUrut[T.urut++ % T.gambarUrut.length] : T.gambar } }] }, finishReason: 'STOP' }] });
			if (j[0] === 'interactions' && q.method === 'POST') return isi.input?.[0]?.type === 'image' && isi.response_format?.type === 'video' ? kirim(200, { id: 'v1_abc-DEF', status: 'in_progress' }) : kirim(400, { error: { message: 'x' } });
			if (j[0] === 'interactions') return kirim(200, { id: j[1], ...T.video });
			if (j[0] === 'files') { s.writeHead(200, { 'content-type': 'video/mp4' }); return s.end(T.isiVideo); }
			return kirim(404, { error: { message: 'x' } });
		}
	});
	await new Promise((r) => server.listen(port, '127.0.0.1', () => r(null)));
	T.asal = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}`;
	/** Variabel lingkungan yang mengarahkan aplikasi ke tiruan ini. */
	const env = { META_APP_ID: '1', META_APP_SECRET: rahasiaMeta, META_GRAPH_URL: `${T.asal}/meta`, META_DIALOG_URL: `${T.asal}/izin/meta`, TIKTOK_ADS_APP_ID: '2', TIKTOK_ADS_SECRET: 'rahasia-tiktok', TIKTOK_ADS_URL: `${T.asal}/tiktok`, TIKTOK_AUTH_URL: `${T.asal}/izin/tiktok`, GOOGLE_ADS_CLIENT_ID: '3', GOOGLE_ADS_CLIENT_SECRET: 'rahasia-google', GOOGLE_ADS_URL: `${T.asal}/google`, GOOGLE_TOKEN_URL: `${T.asal}/token`, GOOGLE_AUTH_URL: `${T.asal}/izin/google`, GEMINI_API_KEY: 'kunci-gemini', GEMINI_URL: T.asal, GEMINI_VIDEO_MODEL: 'gemini-omni-1.2-flash', GROQ_API_KEY: 'x', GROQ_BASE_URL: `${T.asal}/v1` };
	return Object.assign(T, { env, tutup: () => new Promise((r) => { server.closeAllConnections(); server.close(() => r(null)); }) });
}
