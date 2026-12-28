<script>
	/** Beranda: pintu masuk sebelum memilih unit usaha. */
	import { onMount } from 'svelte';
	import { ArrowRight, ChevronRight, CircleHelp, Compass, HeartHandshake, Megaphone, MessageCircle, Plus, Store, Wallet, X } from 'lucide-svelte';
	import { namaKategori, polaKartu } from '$lib/kategoriUnit';
	import KacaLatar from './KacaLatar.svelte';
	import KartuUsaha from './KartuUsaha.svelte';
	import { pasangTur } from '$lib/tur.js';

	/** @typedef {{ id: number, nama: string, slug: string, kategori: string | null, alamat: string | null, induk: string }} Unit */
	/** @type {{ nama: string, units: Unit[] | null, terakhir?: string }} */
	let { nama, units, terakhir = '' } = $props();

	/** Banyaknya kartu kecil di bawah kartu utama */
	const TAMPIL = 5;
	const bagian = [
		{ nama: 'Keuangan & kasir', isi: 'Penjualan, stok, dan laporan', Ikon: Wallet, href: '/finance', ke: (/** @type {string} */ s) => `/finance/${s}` },
		{ nama: 'Pelanggan & penjualan', isi: 'Kontak, penawaran, dan deal', Ikon: HeartHandshake, href: '/finance', ke: (/** @type {string} */ s) => `/finance/${s}/crm` },
		{ nama: 'Pemasaran & iklan', isi: 'Foto, video, dan laba iklan', Ikon: Megaphone, href: '/ecommerce', ke: (/** @type {string} */ s) => `/ecommerce/${s}/iklan` },
		{ nama: 'Toko online', isi: 'Katalog, pesanan, dan website', Ikon: Store, href: '/ecommerce', ke: (/** @type {string} */ s) => `/ecommerce/${s}` },
		{ nama: 'Layanan pelanggan', isi: 'Keluhan dan pertanyaan', Ikon: MessageCircle, href: '/ecommerce', ke: (/** @type {string} */ s) => `/ecommerce/${s}/layanan` },
		{ nama: 'Rencana usaha', isi: 'Susun usaha baru dari nol', Ikon: Compass, href: '/finance/planning', ke: null },
		{ nama: 'Pusat bantuan', isi: 'Panduan dan tanya jawab', Ikon: CircleHelp, href: '/help', ke: null }
	];

	const sapa = (/** @type {number} */ jam) => (jam >= 4 && jam < 11 ? 'pagi' : jam >= 11 && jam < 15 ? 'siang' : jam >= 15 && jam < 18 ? 'sore' : 'malam');
	const tulisHari = (/** @type {Date} */ d, /** @type {string} */ timeZone) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone }).format(d);
	// Server memakai WIB; setelah tampil, sapaan dan tanggal mengikuti perangkat (WITA/WIT)
	let waktu = $state(sapa(new Date(Date.now() + 7 * 3600_000).getUTCHours()));
	let hari = $state(tulisHari(new Date(), 'Asia/Jakarta'));
	onMount(() => {
		waktu = sapa(new Date().getHours());
		hari = tulisHari(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
		return pasangTur('beranda', { baru: units?.length === 0 });
	});

	const utama = $derived(units?.find((u) => u.slug === terakhir) ?? units?.[0]);
	const lain = $derived((units ?? []).filter((u) => u !== utama));
	let tuju = $state(bagian[0]);
	/** @type {HTMLDialogElement} */ let dialog;

	const ket = (/** @type {Unit} */ u) => (u.induk ? `Cabang ${u.induk}` : namaKategori(u.kategori) || 'Unit usaha');

	/** Satu unit langsung ke tujuannya; lebih dari satu memilih unit dulu. @param {typeof bagian[number]} d */
	const alamat = (d) => (!d.ke || !units ? d.href : units.length === 1 ? d.ke(units[0].slug) : units.length ? d.href : '/finance/create');

	/** @param {MouseEvent} e @param {typeof bagian[number]} d */
	function buka(e, d) {
		if (!d.ke || !units || units.length < 2 || e.ctrlKey || e.metaKey || e.shiftKey) return;
		e.preventDefault();
		tuju = d;
		dialog.showModal();
	}
</script>

<svelte:head><title>Beranda | Bizgrow</title></svelte:head>

<div class="bd">
	<KacaLatar warna={utama ? polaKartu(utama.id).cahaya : undefined} />
	<header>
		<h1>Selamat {waktu}, {nama}</h1>
		<p>{hari}</p>
	</header>

	<section aria-labelledby="bd-unit">
		{#if !units}
			<div class="kosong">
				<h2 id="bd-unit">Daftar usahamu belum bisa dimuat</h2>
				<p>Sambungan ke database sedang terganggu. Data yang tersimpan tetap aman.</p>
				<button onclick={() => location.reload()}>Coba lagi</button>
			</div>
		{:else if !utama}
			<div class="kosong">
				<h2 id="bd-unit">Buat unit usaha pertamamu</h2>
				<p>Satu unit untuk satu toko atau cabang. Kasir, stok, dan laporannya langsung bisa dipakai.</p>
				<a href="/finance/create">Buat unit usaha</a>
			</div>
		{:else}
			<div class="kepala">
				<h2 id="bd-unit">Usahamu</h2>
				{#if lain.length > TAMPIL}<a href="/finance">Lihat semua ({units.length})</a>{/if}
			</div>
			<KartuUsaha unit={utama} ket={ket(utama)} utama />
			<ul class="lain">
				{#each lain.slice(0, TAMPIL) as u (u.id)}<li><KartuUsaha unit={u} ket={ket(u)} /></li>{/each}
				<li><a class="tambah" class:lebar={!lain.length} href="/finance/create"><Plus size={22} strokeWidth={1.7} />Tambah usaha</a></li>
			</ul>
		{/if}
	</section>

	<section aria-labelledby="bd-bagian">
		<div class="kepala"><h2 id="bd-bagian">Buka bagian</h2></div>
		<ul class="bagian">
			{#each bagian as d (d.nama)}
				<li><a href={alamat(d)} onclick={(e) => buka(e, d)}>
					<d.Ikon size={24} strokeWidth={1.5} />
					<span><b>{d.nama}</b><small>{d.isi}</small></span>
					<ChevronRight size={18} strokeWidth={1.7} />
				</a></li>
			{/each}
		</ul>
	</section>

	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<dialog bind:this={dialog} aria-labelledby="bd-pilih" onclick={(e) => { if (e.target === dialog) dialog.close(); }}>
		<div>
			<div class="kepala">
				<h2 id="bd-pilih">{tuju.nama} untuk usaha mana?</h2>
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
	.bd { --padat: #fff; --kartu: rgb(255 255 255 / 0.88); --tepi: rgb(28 25 38 / 0.1); --kaca: blur(18px) saturate(1.4); --tinta: #1c1926; --redup: #45414f; --garis: rgb(28 25 38 / 0.12); max-width: 1120px; margin: 0 auto; padding: 4px 0 104px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 36px; font-size: 16px; line-height: 1.45; color: var(--tinta); }
	:global(html.dark) .bd { --padat: #0f172a; --kartu: rgb(15 23 42 / 0.88); --tepi: rgb(255 255 255 / 0.16); --tinta: #f1f3f7; --redup: #c3cbd8; --garis: rgb(255 255 255 / 0.13); }

	.bd > :is(header, section) { position: relative; z-index: 1; min-width: 0; }

	:global(html.dark) .tambah { border-color: rgb(255 255 255 / 0.25); }

	h1, h2 { font-weight: 700; line-height: 1.2; letter-spacing: -0.025em; }
	h1 { font-size: 26px; overflow-wrap: anywhere; }
	h2 { font-size: 19px; }
	header p { margin-top: 4px; font-weight: 500; }
	b { display: block; font-size: 17px; font-weight: 700; letter-spacing: -0.01em; overflow-wrap: anywhere; }
	small { display: block; font-size: 15px; font-weight: 500; color: var(--redup); }
	.bd :global(:is(a, button):focus-visible) { outline: 2px solid var(--tinta); outline-offset: 3px; }

	.kepala { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 32px; margin-bottom: 12px; }
	.kepala a { font-size: 15px; font-weight: 500; text-decoration: underline; text-underline-offset: 4px; }

	.lain { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
	.tambah { display: flex; flex-direction: column; justify-content: space-between; min-height: 132px; height: 100%; padding: 16px; border: 1.5px dashed rgb(28 25 38 / 0.28); border-radius: 18px; background: var(--kartu); -webkit-backdrop-filter: var(--kaca); backdrop-filter: var(--kaca); font-weight: 600; color: var(--tinta); transition: color 0.25s, border-color 0.25s; }
	.tambah:hover { border-color: currentColor; }
	li:has(.lebar) { grid-column: 1 / -1; }
	.lebar { flex-direction: row; justify-content: flex-start; align-items: center; gap: 12px; min-height: 64px; }

	.bagian { padding: 0 18px; border-radius: 24px; background: var(--kartu); -webkit-backdrop-filter: var(--kaca); backdrop-filter: var(--kaca); box-shadow: inset 0 0 0 1px var(--tepi), 0 12px 32px -18px rgb(28 25 38 / 0.35); }
	.bagian li + li, dialog li + li { border-top: 1px solid var(--garis); }
	.bagian a { display: flex; align-items: center; gap: 16px; min-height: 68px; padding: 10px 0; }
	.bagian span { flex: 1; min-width: 0; }
	.bagian :global(svg) { flex: none; }
	.bagian :global(svg:last-child) { color: var(--redup); transition: transform 0.25s; }
	.bagian a:hover :global(svg:last-child) { transform: translateX(3px); }

	.kosong { padding: 32px 24px; border-radius: 24px; background: var(--kartu); -webkit-backdrop-filter: var(--kaca); backdrop-filter: var(--kaca); box-shadow: inset 0 0 0 1px var(--tepi), 0 12px 32px -18px rgb(28 25 38 / 0.35); }
	.kosong h2 { font-size: 24px; }
	.kosong p { margin: 8px 0 22px; max-width: 32em; color: var(--redup); }
	.kosong :is(a, button) { display: inline-flex; align-items: center; min-height: 48px; padding: 0 22px; border-radius: 14px; background: #262033; color: #fff; font-weight: 600; }
	:global(html.dark) .kosong :is(a, button) { background: #f1f3f7; color: #1c1926; }

	dialog { width: 100%; max-width: 100%; max-height: 80dvh; margin: auto 0 0; padding: 0; border: 0; border-radius: 24px 24px 0 0; background: var(--padat); color: inherit; overflow: auto; overscroll-behavior: contain; }
	dialog::backdrop { background: rgb(15 13 22 / 0.5); }
	dialog > div { padding: 22px 22px max(22px, env(safe-area-inset-bottom)); }
	dialog .kepala { align-items: flex-start; }
	dialog .kepala button { flex: none; display: grid; place-items: center; width: 44px; height: 44px; margin: -10px -10px 0 0; }
	dialog li a { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 66px; padding: 10px 0; }
	dialog li a:hover b { text-decoration: underline; text-underline-offset: 4px; }
	dialog li :global(svg) { flex: none; color: var(--redup); }

	@media (max-width: 639px) {
		.lain li:last-child:nth-child(odd) { grid-column: 1 / -1; }
		.lain li:last-child:nth-child(odd) .tambah { flex-direction: row; justify-content: flex-start; align-items: center; gap: 12px; min-height: 64px; }
	}
	@media (min-width: 640px) {
		.lain { grid-template-columns: repeat(3, minmax(0, 1fr)); }
		dialog { width: 460px; margin: auto; border-radius: 24px; }
	}
	@media (min-width: 960px) {
		.bd { grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 32px 40px; padding-top: 16px; align-items: start; }
		header { grid-column: 1 / -1; display: flex; align-items: baseline; justify-content: space-between; gap: 24px; }
		h1 { font-size: 32px; }
	}
	@media (prefers-reduced-motion: reduce) { .bd :global(*) { transition: none !important; } }
</style>
