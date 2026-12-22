/**
 * Satu-satunya JavaScript di halaman publik (ditanam di HTML, tanpa berkas tambahan): hitung mundur, putar video,
 * animasi, asal iklan (UTM), hitung kunjungan, dan pixel iklan. Tanpa JavaScript pun isi, tautan, dan formulir tetap jalan.
 */
function jalankan() {
	const r = document.querySelector('.lp');
	const c = JSON.parse(document.getElementById('lp-data')?.textContent || '{}');
	if (!r) return;
	const w = /** @type {any} */ (window);
	const semua = (/** @type {string} */ s) => /** @type {HTMLElement[]} */ ([...document.querySelectorAll(s)]);
	const q = new URLSearchParams(location.search);

	const jam = semua('[data-sampai]');
	if (jam.length) {
		const detak = () => jam.forEach((el) => {
			const s = Math.floor((Number(el.dataset.sampai) - Date.now()) / 1000);
			if (s <= 0) { if (el.isConnected) { const p = document.createElement('p'); p.textContent = el.dataset.selesai || ''; el.replaceWith(p); } return; }
			const n = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
			el.querySelectorAll('b').forEach((b, i) => { b.textContent = String(n[i]).padStart(2, '0'); });
		});
		detak(); setInterval(detak, 1000);
	}
	semua('[data-video]').forEach((el) => el.addEventListener('click', (ev) => {
		ev.preventDefault();
		const f = document.createElement('iframe');
		f.src = el.dataset.video || ''; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.title = 'Video';
		el.replaceChildren(f);
	}));
	if ('IntersectionObserver' in w) {
		const o = new IntersectionObserver((d) => d.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('lp-tampak'); o.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
		semua('.lp-an').forEach((el) => o.observe(el));
		r.classList.add('lp-js');
	}

	// Asal iklan ikut tersimpan pada data calon pelanggan
	let asal = '';
	try {
		asal = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].map((n) => q.get(n) && `${n.slice(4)}=${q.get(n)}`).filter(Boolean).join(', ') || (q.get('fbclid') ? 'source=facebook' : q.get('gclid') ? 'source=google' : q.get('ttclid') ? 'source=tiktok' : '');
		if (asal) sessionStorage.setItem('lp_asal', asal); else asal = sessionStorage.getItem('lp_asal') || '';
	} catch { /* penyimpanan browser dimatikan */ }
	semua('input[name=asal]').forEach((el) => { /** @type {HTMLInputElement} */ (el).value = asal; });
	if (c.pratinjau) return;

	const muat = (/** @type {string} */ src) => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.append(s); };
	const l = c.lacak || {};
	if (l.meta) {
		/** @type {any} */
		const f = (w.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); });
		w._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
		muat('https://connect.facebook.net/en_US/fbevents.js');
		w.fbq('init', l.meta); w.fbq('track', 'PageView');
	}
	if (l.google) {
		w.dataLayer = w.dataLayer || [];
		w.gtag = function () { w.dataLayer.push(arguments); };
		const id = l.google.split('/')[0];
		muat(`https://www.googletagmanager.com/gtag/js?id=${id}`);
		w.gtag('js', new Date()); w.gtag('config', id);
	}
	if (l.tiktok) {
		const t = (w.ttq = w.ttq || []);
		w.TiktokAnalyticsObject = 'ttq';
		['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie'].forEach((m) => { t[m] = function () { t.push([m, ...arguments]); }; });
		t._i = { [l.tiktok]: [] }; t._t = { [l.tiktok]: Date.now() }; t._o = { [l.tiktok]: {} };
		muat(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${l.tiktok}&lib=ttq`);
		t.page();
	}
	const kejadian = (/** @type {string} */ n) => {
		if (w.fbq) w.fbq('track', n);
		if (w.gtag) {
			w.gtag('event', n === 'Lead' ? 'generate_lead' : n === 'Contact' ? 'contact' : 'begin_checkout');
			if (l.google.includes('/') && n === 'Lead') w.gtag('event', 'conversion', { send_to: l.google });
		}
		if (w.ttq) w.ttq.track(n === 'Lead' ? 'SubmitForm' : n);
	};
	document.addEventListener('click', (ev) => {
		const a = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-lacak]'));
		if (a?.dataset.lacak) kejadian(a.dataset.lacak);
	});

	const lead = document.querySelector('[data-lead]');
	if (lead) {
		kejadian('Lead');
		// alamat dibersihkan supaya muat ulang tidak dihitung sebagai data baru
		q.delete('terkirim'); history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '') + location.hash);
		const h = /** @type {HTMLElement} */ (lead).dataset.lead;
		if (h) setTimeout(() => { location.href = h; }, 1500);
	}
	try {
		if (!sessionStorage.getItem(`lp_lihat_${c.id}`)) { sessionStorage.setItem(`lp_lihat_${c.id}`, '1'); navigator.sendBeacon(`${location.pathname}/lihat`); }
	} catch { /* tidak dihitung */ }
}

export const SKRIP_PUBLIK = `(${jalankan.toString()})()`;
