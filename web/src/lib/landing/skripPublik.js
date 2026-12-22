import { pasangGerak } from './gerak.js';

/**
 * Satu-satunya JavaScript di halaman publik (ditanam di HTML, tanpa berkas tambahan): hitung mundur, putar video,
 * animasi, asal iklan (UTM), analisis kunjungan, dan pixel iklan. Tanpa JavaScript pun isi, tautan, dan formulir tetap jalan.
 */
/** @param {(r: HTMLElement) => void} pasangGerak */
function jalankan(pasangGerak) {
	const r = /** @type {HTMLElement | null} */ (document.querySelector('.lp'));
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
	pasangGerak(r);

	const awas = (/** @type {HTMLElement[]} */ d, /** @type {(el: HTMLElement) => void} */ kerja) => {
		if (!('IntersectionObserver' in w)) return;
		const o = new IntersectionObserver((x) => x.forEach((y) => { if (y.isIntersecting) { o.unobserve(y.target); kerja(/** @type {HTMLElement} */ (y.target)); } }));
		d.forEach((el) => o.observe(el));
	};
	// Angka naik dari nol: "1.250+" → bagian angkanya saja, format aslinya dipertahankan
	if (!matchMedia('(prefers-reduced-motion: reduce)').matches) awas(semua('[data-naik] b'), (el) => {
		const teks = el.textContent || '', cocok = teks.match(/\d[\d.]*/);
		const n = cocok ? Number(cocok[0].replace(/\./g, '')) : 0;
		if (!cocok || !n || n > 1e9) return;
		const awal = performance.now();
		const langkah = (/** @type {number} */ t) => {
			const p = Math.min(1, (t - awal) / 1100);
			el.textContent = p < 1 ? teks.replace(cocok[0], cocok[0].includes('.') ? Math.round(n * (1 - (1 - p) ** 3)).toLocaleString('id-ID') : String(Math.round(n * (1 - (1 - p) ** 3)))) : teks;
			if (p < 1) requestAnimationFrame(langkah);
		};
		requestAnimationFrame(langkah);
	});
	semua('[data-geser]').forEach((el) => {
		const jalur = /** @type {HTMLElement} */ (el.querySelector('.lp-gs-r'));
		const maju = (/** @type {number} */ a) => {
			const lebar = (/** @type {HTMLElement} */ (jalur.children[0])?.offsetWidth || 300) + 14, ujung = jalur.scrollWidth - jalur.clientWidth - 4;
			jalur.scrollTo({ left: a > 0 && jalur.scrollLeft >= ujung ? 0 : a < 0 && jalur.scrollLeft < 4 ? ujung + 4 : jalur.scrollLeft + a * lebar, behavior: 'smooth' });
		};
		el.querySelectorAll('.lp-gs-a button').forEach((b, i) => b.addEventListener('click', () => maju(i ? 1 : -1)));
		if (el.dataset.geser === 'auto' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
			let diam = false;
			['pointerenter', 'focusin', 'touchstart'].forEach((n) => el.addEventListener(n, () => (diam = true), { passive: true }));
			el.addEventListener('pointerleave', () => (diam = false));
			setInterval(() => { if (!diam && !document.hidden) maju(1); }, 4500);
		}
	});
	semua('[data-tab]').forEach((el) => {
		const t = [...el.querySelectorAll('[role=tab]')], p = [...el.querySelectorAll('[role=tabpanel]')];
		const buka = (/** @type {number} */ i) => { t.forEach((x, j) => x.setAttribute('aria-selected', String(i === j))); p.forEach((x, j) => x.classList.toggle('lp-tab-buka', i === j)); };
		t.forEach((x, i) => x.addEventListener('click', () => buka(i)));
		buka(0);
	});
	semua('[data-banding] input').forEach((el) => el.addEventListener('input', () => el.parentElement?.style.setProperty('--p', `${/** @type {HTMLInputElement} */ (el).value}%`)));
	semua('[data-salin]').forEach((el) => el.addEventListener('click', async () => {
		const asli = el.innerHTML;
		try { await navigator.clipboard.writeText(el.dataset.salin || ''); el.textContent = 'Tersalin'; setTimeout(() => (el.innerHTML = asli), 1800); } catch { /* kodenya tetap terlihat untuk disalin manual */ }
	}));
	semua('img[data-besar]').forEach((el) => el.addEventListener('click', () => {
		const d = document.createElement('div'), g = document.createElement('img');
		d.className = 'lp-lihat'; g.src = /** @type {HTMLImageElement} */ (el).src; g.alt = /** @type {HTMLImageElement} */ (el).alt; d.append(g);
		const tutup = () => { d.remove(); removeEventListener('keydown', tombol); };
		const tombol = (/** @type {KeyboardEvent} */ ev) => { if (ev.key === 'Escape') tutup(); };
		d.addEventListener('click', tutup); addEventListener('keydown', tombol); r.append(d);
	}));
	document.addEventListener('click', (ev) => { document.querySelectorAll('.lp-ham[open]').forEach((h) => { if (!h.contains(/** @type {Node} */ (ev.target)) || /** @type {HTMLElement} */ (ev.target).closest('a')) h.removeAttribute('open'); }); });
	semua('.lp-tirai').forEach((el) => {
		const kunci = `lp_popup_${el.id}`;
		/** @type {Element | null} */
		let asal = null;
		const pernah = () => { try { return !!sessionStorage.getItem(kunci); } catch { return false; } };
		const buka = () => { asal = document.activeElement; el.classList.add('lp-buka'); try { sessionStorage.setItem(kunci, '1'); } catch { /* boleh gagal */ } /** @type {HTMLElement} */ (el.querySelector('.lp-tutup'))?.focus(); };
		const tutup = () => { el.classList.remove('lp-buka'); if (location.hash === `#${el.id}`) location.hash = '_'; if (asal instanceof HTMLElement) asal.focus({ preventScroll: true }); };
		el.addEventListener('click', (ev) => { if (ev.target === el || /** @type {HTMLElement} */ (ev.target).closest('.lp-tutup')) tutup(); });
		addEventListener('keydown', (ev) => { if (ev.key === 'Escape') tutup(); });
		document.querySelectorAll(`a[href="#${CSS.escape(el.id)}"]`).forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); buka(); }));
		const otomatis = () => { if (!pernah()) buka(); };
		if (el.dataset.pemicu === 'waktu') setTimeout(otomatis, Number(el.dataset.tunda || 5) * 1000);
		if (el.dataset.pemicu === 'keluar') {
			document.addEventListener('mouseout', (ev) => { if (!ev.relatedTarget && ev.clientY < 10) otomatis(); });
			// Di HP tidak ada kursor: tanda mau pergi = menggulir cepat ke atas setelah membaca
			let puncak = 0; addEventListener('scroll', () => { puncak = Math.max(puncak, scrollY); if (matchMedia('(pointer: coarse)').matches && puncak > 900 && puncak - scrollY > 500) otomatis(); }, { passive: true });
		}
	});

	// Asal iklan ikut tersimpan pada data calon pelanggan
	let asal = '';
	try {
		asal = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].map((n) => q.get(n) && `${n.slice(4)}=${q.get(n)}`).filter(Boolean).join(', ') || (q.get('fbclid') ? 'source=facebook' : q.get('gclid') ? 'source=google' : q.get('ttclid') ? 'source=tiktok' : '');
		if (asal) sessionStorage.setItem('lp_asal', asal); else asal = sessionStorage.getItem('lp_asal') || '';
	} catch { /* penyimpanan browser dimatikan */ }
	semua('input[name=asal]').forEach((el) => { /** @type {HTMLInputElement} */ (el).value = asal; });
	if (c.pratinjau) return;

	// ── Analisis: kunci acak per kunjungan. Tidak ada nama, IP, atau alamat perujuk lengkap yang dikirim ──
	const HURUF = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', namaK = `lp_k_${c.id}`;
	const p = (/** @type {string} */ n) => (q.get(n) || '').slice(0, 100);
	let rujuk = '';
	try { rujuk = document.referrer ? new URL(document.referrer).host : ''; } catch { /* perujuk aneh */ }
	const dari = { s: p('utm_source'), m: p('utm_medium'), k: p('utm_campaign'), n: p('utm_content'), i: q.get('gclid') || q.get('wbraid') || q.get('gbraid') ? 'gg' : q.get('ttclid') ? 'tt' : q.get('fbclid') ? 'fb' : '', r: rujuk };
	const tanda = [dari.s, dari.m, dari.k, dari.n, dari.i].join('|'), adaTanda = tanda !== '||||';
	let kunci = '', baruBuka = true, pertama = 1;
	try { const [k, t] = (sessionStorage.getItem(namaK) || '').split(' ~ '); if (/^[2-9A-Z]{20}$/.test(k) && (!adaTanda || t === tanda)) { kunci = k; baruBuka = false; } } catch { /* penyimpanan browser dimatikan */ }
	if (!kunci) {
		kunci = [...crypto.getRandomValues(new Uint8Array(20))].map((b) => HURUF[b % 31]).join('');
		try { sessionStorage.setItem(namaK, `${kunci} ~ ${tanda}`); pertama = localStorage.getItem(`lp_baru_${c.id}`) ? 0 : 1; localStorage.setItem(`lp_baru_${c.id}`, '1'); } catch { /* dihitung sebagai pengunjung baru */ }
	}
	semua('input[name=kunci]').forEach((el) => { /** @type {HTMLInputElement} */ (el).value = kunci; });
	// Pesanan di toko dalam 30 hari dihitung milik iklan terakhir; kunjungan langsung tidak menimpa asal iklan
	try {
		new Set(semua('a[href^="/store/"]').map((a) => (a.getAttribute('href') || '').split(/[/?#]/)[2])).forEach((t) => {
			const n = `lp_toko_${t}`, ada = JSON.parse(localStorage.getItem(n) || 'null');
			if (baruBuka && (adaTanda || (rujuk && rujuk !== location.host) || !ada || Date.now() - ada.t > 2592e6)) localStorage.setItem(n, JSON.stringify({ v: `${c.id}.${kunci}`, t: Date.now() }));
		});
	} catch { /* tidak terkait */ }
	const denganKode = (/** @type {string} */ h) => {
		if (!c.kode || !/^https:\/\/wa\.me\//.test(h)) return h;
		const u = new URL(h);
		return `${u.origin}${u.pathname}?text=${encodeURIComponent(`${u.searchParams.get('text') || 'Halo, saya mau bertanya.'}\n\nKode: ${kunci.slice(0, 6)}`)}`;
	};
	semua('a[href^="https://wa.me/"]').forEach((a) => a.setAttribute('href', denganKode(a.getAttribute('href') || '')));

	let gulir = 0, detik = 0, kirimKe = 0, terakhir = '';
	const ukur = () => { const t = document.documentElement.scrollHeight; gulir = Math.max(gulir, Math.min(100, Math.round(((scrollY + innerHeight) / Math.max(1, t)) * 100))); };
	/** @param {{ e: string, r: string, j: string }[]} [klik] @param {boolean} [masuk] */
	const kabar = (klik, masuk) => {
		const isi = `${gulir}/${Math.floor(detik / 5)}`;
		if (!klik && !masuk && (isi === terakhir || kirimKe > 20)) return;
		terakhir = isi; kirimKe++;
		try { navigator.sendBeacon(`${location.pathname}/lihat`, JSON.stringify({ k: kunci, m: masuk ? 1 : 0, b: pertama, g: gulir, d: Math.round(detik), a: masuk ? dari : undefined, c: klik })); } catch { /* tidak dihitung */ }
	};
	const jenis = (/** @type {string} */ h) => (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(h) ? 'wa' : h.startsWith('/store/') ? 'toko' : 'lain');
	const mulai = () => {
		if (baruBuka) kabar(undefined, true);
		setTimeout(ukur, 1200);
		addEventListener('scroll', ukur, { passive: true });
		setInterval(() => { if (!document.hidden && detik < 3600) detik++; }, 1000);
		document.addEventListener('visibilitychange', () => { if (document.hidden) kabar(); });
		addEventListener('pagehide', () => kabar());
	};
	document.addEventListener('click', (ev) => {
		const a = /** @type {HTMLElement} */ (ev.target).closest('a[href]'), h = a?.getAttribute('href') || '';
		const e = a?.closest('.lp-e')?.id.replace(/^e-/, '') || (a?.closest('.lp-wa') ? 'wa-mengambang' : '');
		if (e && !h.startsWith('#')) kabar([{ e, r: /** @type {HTMLElement} */ (a).dataset.produk || '', j: jenis(h) }]);
	});
	if (/** @type {any} */ (document).prerendering) document.addEventListener('prerenderingchange', mulai, { once: true }); else mulai();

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
		const h = denganKode(/** @type {HTMLElement} */ (lead).dataset.lead || '');
		if (h) setTimeout(() => { const e = lead.closest('.lp-e')?.id.replace(/^e-/, ''); if (e && jenis(h) === 'wa') kabar([{ e, r: '', j: 'wa' }]); location.href = h; }, 1500);
	}
}

export const SKRIP_PUBLIK = `(${jalankan.toString()})(${pasangGerak.toString()})`;
