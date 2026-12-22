<script>
	import Halaman from '$lib/landing/Halaman.svelte';
	import { SKRIP_PUBLIK } from '$lib/landing/skripPublik.js';
	import { fontDipakai, teksPolos, urlFont } from '$lib/landing/alat.js';
	import { semuaElemen } from '$lib/landing/model.js';

	let { data, form } = $props();
	const dok = $derived(data.dok);
	const judul = $derived(dok.seo.judul || data.judul);
	const cari = (/** @type {string} */ jenis) => semuaElemen(dok).find((e) => e.jenis === jenis);
	const deskripsi = $derived(dok.seo.deskripsi || teksPolos(cari('teks')?.data.html).slice(0, 160));
	const gambar = $derived.by(() => {
		const g = dok.seo.gambar || semuaElemen(dok).find((e) => e.jenis === 'gambar' && e.data.src && !e.data.src.endsWith('.svg'))?.data.src;
		return g ? new URL(g, data.asal).href : '';
	});
	const font = $derived(urlFont(fontDipakai(dok)));
	// "<" diloloskan supaya isi JSON tidak bisa menutup elemen <script>
	const isian = $derived(JSON.stringify({ id: data.id, lacak: dok.lacak, kode: dok.wa.kode, pratinjau: data.pratinjau }).replace(/</g, '\\u003c'));
</script>

<svelte:head>
	<title>{judul}</title>
	{#if deskripsi}<meta name="description" content={deskripsi} />{/if}
	<meta property="og:type" content="website" /><meta property="og:title" content={judul} /><meta property="og:url" content={data.asal} />
	{#if deskripsi}<meta property="og:description" content={deskripsi} />{/if}
	{#if gambar}<meta property="og:image" content={gambar} /><meta name="twitter:card" content="summary_large_image" />{/if}
	<link rel="canonical" href={data.asal} />
	{#if data.pratinjau}<meta name="robots" content="noindex" />{/if}
	{#if font}<link rel="stylesheet" href={font} />{/if}
</svelte:head>

{#if data.pratinjau}<p style="margin:0;padding:8px 16px;background:#15191d;color:#fff;font:600 13px/1.5 system-ui;text-align:center">Pratinjau draf. Hanya kamu yang bisa melihat ini.</p>{/if}
<Halaman {dok} k={{ produk: data.produk, toko: data.toko, terkirim: data.terkirim, galat: form?.pesan ? form : null }} />

{@html `<script type="application/json" id="lp-data">${isian}</` + 'script>'}
{@html `<script>${SKRIP_PUBLIK}</` + 'script>'}
