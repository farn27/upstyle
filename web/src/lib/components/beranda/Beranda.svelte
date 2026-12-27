<script>
	/** Beranda: pintu masuk sebelum memilih unit usaha. Tampilan mengikuti landing page. */
	import { onMount } from 'svelte';
	import { ArrowRight, Plus, X } from 'lucide-svelte';
	import { gambarKategori, namaKategori } from '$lib/kategoriUnit';

	/** @typedef {{ id: number, nama: string, slug: string, kategori: string | null, induk: string }} Unit */
	/** @type {{ nama: string, units: Unit[] | null }} */
	let { nama, units } = $props();

	const TAMPIL = 6;
	const divisi = [
		{ nama: 'Keuangan & kasir', isi: 'Penjualan, stok, dan laporan', gambar: 'kasir', href: '/finance', ke: (/** @type {string} */ s) => `/finance/${s}` },
		{ nama: 'Pelanggan & penjualan', isi: 'Kontak, penawaran, dan deal', gambar: 'sasaran', href: '/finance', ke: (/** @type {string} */ s) => `/finance/${s}/crm` },
		{ nama: 'Pemasaran & iklan', isi: 'Foto, video, dan laba iklan', gambar: 'megafon', href: '/ecommerce', ke: (/** @type {string} */ s) => `/ecommerce/${s}/iklan` },
		{ nama: 'Toko online', isi: 'Katalog, pesanan, dan website', gambar: 'tas', href: '/ecommerce', ke: (/** @type {string} */ s) => `/ecommerce/${s}` },
		{ nama: 'Layanan pelanggan', isi: 'Keluhan dan pertanyaan', gambar: 'chat', href: '/ecommerce', ke: (/** @type {string} */ s) => `/ecommerce/${s}/layanan` },
		{ nama: 'Rencana usaha', isi: 'Susun usaha baru dari nol', gambar: 'grafik', href: '/finance/planning', ke: null }
	];

	const sapa = (/** @type {number} */ jam) => (jam >= 4 && jam < 11 ? 'pagi' : jam >= 11 && jam < 15 ? 'siang' : jam >= 15 && jam < 18 ? 'sore' : 'malam');
	// Server memakai WIB; setelah tampil, sapaan mengikuti jam di perangkat (WITA/WIT)
	let waktu = $state(sapa(new Date(Date.now() + 7 * 3600_000).getUTCHours()));
	onMount(() => { waktu = sapa(new Date().getHours()); });

	let tuju = $state(divisi[0]);
	/** @type {HTMLDialogElement} */ let dialog;

	const ajakan = $derived(!units ? 'Daftar unit usahamu belum bisa dimuat. Data yang tersimpan tetap aman.' : units.length === 1 ? `${units[0].nama} siap dibuka.` : units.length ? 'Mau masuk ke usaha yang mana?' : 'Buat unit usaha pertamamu. Satu unit untuk satu toko atau cabang.');
	const ket = (/** @type {Unit} */ u) => (u.induk ? `Cabang ${u.induk}` : namaKategori(u.kategori) || 'Unit usaha');

	/** Satu unit langsung ke tujuannya; lebih dari satu memilih unit dulu. @param {typeof divisi[number]} d */
	const alamat = (d) => (!d.ke || !units ? d.href : units.length === 1 ? d.ke(units[0].slug) : units.length ? d.href : '/finance/create');

	/** @param {MouseEvent} e @param {typeof divisi[number]} d */
	function buka(e, d) {
		if (!d.ke || !units || units.length < 2 || e.ctrlKey || e.metaKey || e.shiftKey) return;
		e.preventDefault();
		tuju = d;
		dialog.showModal();
	}
</script>

<svelte:head><title>Beranda | Bizgrow</title></svelte:head>

<div class="bd">
	<header>
		<div>
			<h1><span>Selamat {waktu},</span> {nama}</h1>
			<p>{ajakan}</p>
			{#if !units}<button class="tombol" onclick={() => location.reload()}>Coba lagi</button>
			{:else if !units.length}<a class="tombol" href="/finance/create">Buat unit usaha</a>{/if}
		</div>
		<img src="/beranda/sambut.webp" alt="" width="1160" height="581" fetchpriority="high" />
	</header>

	{#if units?.length}
		<section aria-labelledby="bd-unit">
			<div class="kepala">
				<h2 id="bd-unit">Unit usaha</h2>
				<a href="/finance/create"><Plus size={18} strokeWidth={1.8} />Tambah unit</a>
			</div>
			<ul class="unit">
				{#each units.slice(0, TAMPIL) as u (u.id)}
					<li><a href="/finance/{u.slug}">
						<em><img src="/beranda/{gambarKategori(u.kategori)}.webp" alt="" width="320" height="320" /></em>
						<span><b>{u.nama}</b><small>{ket(u)}</small></span>
						<i><ArrowRight size={20} strokeWidth={1.7} /></i>
					</a></li>
				{/each}
			</ul>
			{#if units.length > TAMPIL}<a class="tombol garis" href="/finance">Lihat semua {units.length} unit</a>{/if}
		</section>
	{/if}

	<section aria-labelledby="bd-divisi">
		<div class="kepala"><h2 id="bd-divisi">Langsung ke bagian</h2></div>
		<ul class="divisi">
			{#each divisi as d (d.nama)}
				<li><a href={alamat(d)} onclick={(e) => buka(e, d)}>
					<img src="/beranda/{d.gambar}.webp" alt="" width="320" height="320" loading="lazy" decoding="async" />
					<b>{d.nama}</b><small>{d.isi}</small>
				</a></li>
			{/each}
		</ul>
	</section>

	<footer>
		<p>Butuh bantuan memakai Bizgrow?</p>
		<a href="/help">Buka pusat bantuan</a>
	</footer>

	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<dialog bind:this={dialog} aria-labelledby="bd-pilih" onclick={(e) => { if (e.target === dialog) dialog.close(); }}>
		<div>
			<div class="kepala">
				<h2 id="bd-pilih">{tuju.nama} untuk unit mana?</h2>
				<button aria-label="Tutup" onclick={() => dialog.close()}><X size={22} strokeWidth={1.7} /></button>
			</div>
			<ul>
				{#each units ?? [] as u (u.id)}
					<li><a href={tuju.ke?.(u.slug) ?? tuju.href}><span><b>{u.nama}</b><small>{ket(u)}</small></span><ArrowRight size={20} strokeWidth={1.7} /></a></li>
				{/each}
			</ul>
		</div>
	</dialog>
</div>

<style>
	/* Warna dan huruf mengikuti landing page: kabut, kertas, tinta. */
	.bd { --kabut: #e6e3ea; --kertas: #f5f4f7; --kartu: #fff; --tinta: #262033; --redup: #655e74; --garis: rgb(38 32 51 / 0.12); max-width: 1180px; margin: 0 auto; padding: 0 0 104px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 48px; font-size: 16px; line-height: 1.45; color: var(--tinta); }
	:global(html.dark) .bd { --kabut: #262033; --kertas: #1d1928; --kartu: #262033; --tinta: #f3f1f6; --redup: #aca5ba; --garis: rgb(255 255 255 / 0.14); }
	:global(html:not(.dark) body:has(.bd) .bg-slate-50.min-h-screen) { background: #f5f4f7; }
	:global(html.dark body:has(.bd) .bg-slate-50.min-h-screen) { background: #14111c; }

	h1, h2 { font-weight: 500; line-height: 1.08; }
	h2 { text-wrap: balance; }
	h1 { font-size: clamp(38px, 5vw, 64px); letter-spacing: -0.05em; overflow-wrap: anywhere; }
	h1 span { white-space: nowrap; }
	h2 { font-size: clamp(24px, 2.6vw, 32px); letter-spacing: -0.04em; }
	b { display: block; font-weight: 600; letter-spacing: -0.015em; overflow-wrap: anywhere; }
	small { display: block; font-size: 14px; color: var(--redup); overflow-wrap: anywhere; }
	img { height: auto; }
	.bd :is(a, button):focus-visible { outline: 2px solid var(--tinta); outline-offset: 3px; }

	header { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; padding: 32px 24px 20px; border-radius: 28px; background: var(--kabut); overflow: hidden; }
	header p { margin-top: 14px; max-width: 24em; font-size: 18px; color: var(--redup); }
	header img { width: 100%; max-width: 580px; margin: 0 auto; }

	.tombol { display: inline-flex; align-items: center; justify-content: center; min-height: 52px; margin-top: 24px; padding: 0 26px; border-radius: 26px; background: var(--tinta); color: var(--kertas); font-weight: 600; }
	.garis { background: transparent; color: inherit; box-shadow: inset 0 0 0 1px currentColor; }

	.kepala { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 20px; }
	.kepala a { flex: none; display: inline-flex; align-items: center; gap: 6px; min-height: 44px; font-weight: 500; }
	.kepala a:hover { text-decoration: underline; text-underline-offset: 4px; }

	.unit { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
	.unit a { display: flex; align-items: center; gap: 14px; height: 100%; padding: 12px 18px 12px 12px; border-radius: 24px; background: var(--kartu); }
	.unit em { flex: none; width: 76px; border-radius: 16px; background: var(--kabut); overflow: hidden; }
	.unit img { width: 100%; transform: translateY(-9%) scale(1.3); }
	:global(html.dark) .unit em { background: var(--kertas); }
	.unit span { flex: 1; min-width: 0; }
	.unit b { font-size: 18px; line-height: 1.25; }
	.unit small { margin-top: 2px; }
	.unit i { flex: none; color: var(--redup); transition: transform 0.35s cubic-bezier(0.2, 0.7, 0.2, 1), color 0.35s; }
	.unit a:hover i { transform: translateX(4px); color: var(--tinta); }

	.divisi { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
	.divisi a { display: block; height: 100%; padding: 12px 16px 20px; border-radius: 24px; background: var(--kabut); }
	.divisi img { width: 100%; max-width: 128px; margin: 0 auto 6px; transition: transform 0.6s cubic-bezier(0.2, 0.7, 0.2, 1); }
	.divisi a:hover img { transform: translateY(-6px); }
	.divisi b { line-height: 1.25; }
	.divisi small { margin-top: 4px; line-height: 1.35; }

	footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 24px; padding-top: 24px; border-top: 1px solid var(--garis); }
	footer p { color: var(--redup); }
	footer a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 500; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: var(--garis); }

	dialog { width: 100%; max-width: 100%; max-height: 80dvh; margin: auto 0 0; padding: 0; border: 0; border-radius: 28px 28px 0 0; background: var(--kertas); color: inherit; overflow: auto; overscroll-behavior: contain; }
	dialog::backdrop { background: rgb(29 25 40 / 0.5); }
	dialog > div { padding: 24px 24px max(24px, env(safe-area-inset-bottom)); }
	dialog .kepala { align-items: flex-start; margin-bottom: 12px; }
	dialog .kepala button { flex: none; display: grid; place-items: center; width: 44px; height: 44px; margin: -8px -10px 0 0; }
	dialog li + li { border-top: 1px solid var(--garis); }
	dialog li a { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 68px; padding: 10px 0; }
	dialog li a:hover b { text-decoration: underline; text-underline-offset: 4px; }
	dialog li :global(svg) { flex: none; color: var(--redup); }

	@media (min-width: 640px) {
		.unit { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.divisi { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
		.divisi a { padding: 20px 28px 28px; }
		.divisi img { max-width: 168px; }
		.divisi b { font-size: 20px; letter-spacing: -0.025em; }
		.divisi small { font-size: 15px; }
		dialog { width: 480px; margin: auto; border-radius: 28px; }
	}
	@media (min-width: 960px) {
		.bd { gap: 64px; }
		header { grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); align-items: center; gap: 32px; padding: 36px 40px 36px 48px; }
		.unit { gap: 16px; }
		.unit:has(li:nth-child(3)) { grid-template-columns: repeat(3, minmax(0, 1fr)); }
		.unit em { width: 92px; }
	}
	@media (prefers-reduced-motion: reduce) { .bd :global(*) { transition: none !important; } }
</style>
