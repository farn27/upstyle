<script>
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, untrack } from 'svelte';
	import Bingkai from '$lib/iklan/Bingkai.svelte';
	import Foto from '$lib/iklan/studio/Foto.svelte';
	import Otomatis from '$lib/iklan/studio/Otomatis.svelte';
	import Pustaka from '$lib/iklan/studio/Pustaka.svelte';
	import Teks from '$lib/iklan/studio/Teks.svelte';
	import Video from '$lib/iklan/studio/Video.svelte';
	import { kecilkan, muatGambar } from '$lib/iklan/studio/kanvas.js';
	let { data } = $props();
	/** @type {{ pesan?: string, error?: string } | null} */ let kabar = $state(null);
	const merek = untrack(() => data.unit.namaUnit), TAB = [['otomatis', 'Buat otomatis'], ['foto', 'Foto iklan'], ['video', 'Video iklan'], ['teks', 'Teks iklan'], ['pustaka', 'Pustaka']];
	// Disimpan di halaman ini supaya pindah tab tidak menghapus pekerjaan
	let foto = $state({ asli: /** @type {any} */ (null), nama: '', ukuran: '4:5', tata: 'penuh', warna: '#1d4d40', aksen: '#f2c14e', huruf: 'Manrope', judul: '', sub: '', harga: '', coret: '', tombol: 'Pesan sekarang', merek, zoom: 1, gx: 0, gy: 0, cahaya: 0, kontras: 0, jenuh: 0, buang: false, toleransi: 22 });
	let video = $state({ adegan: /** @type {any[]} */ ([]), penutup: { aktif: true, judul: 'Pesan hari ini', sub: '', harga: '', coret: '', tombol: 'Pesan sekarang', detik: 2.5 }, ukuran: '9:16', tata: 'penuh', alih: 'halus', warna: '#1d4d40', aksen: '#f2c14e', huruf: 'Manrope', merek, musik: /** @type {any} */ (null), namaMusik: '', keras: 60 });
	let auto = $state({ asli: /** @type {any} */ (null), produk: '', nama: '', harga: '', cerita: '', promo: '', gaya: 'santai', jumlah: 3, klip: false, catatan: '', hasil: /** @type {any} */ (null) });
	let teks = $state({ tempat: 'meta', produk: '', cerita: '', promo: '', gaya: 'santai', judul: '', isi: '', versi: /** @type {any[]} */ ([]) });
	const lapor = (/** @type {typeof kabar} */ k) => { kabar = k; if (k) window.scrollTo({ top: 0, behavior: 'smooth' }); };
	const buka = (/** @type {string} */ t) => goto(`?tab=${t}`, { noScroll: true, keepFocus: true });
	/** Hasil otomatis dibuka di alat manual dengan setelan yang sama. */
	const kefoto = (/** @type {any} */ v) => { Object.assign(foto, { asli: v.asli, nama: v.nama, ukuran: v.ukuran, tata: v.tata, warna: v.warna, aksen: v.aksen, huruf: v.huruf, judul: v.judul, sub: v.sub, harga: v.harga, coret: v.coret, tombol: v.tombol, merek: v.merek, zoom: 1, gx: 0, gy: 0, cahaya: 0, kontras: 0, jenuh: 0, buang: false, toleransi: 22, ...v.setelan }); buka('foto'); };
	const kevideo = (/** @type {any} */ v) => { Object.assign(video, { adegan: v.adegan.map((/** @type {any} */ a) => ({ ...a, id: crypto.randomUUID() })), penutup: { ...v.penutup }, ukuran: '9:16', tata: v.tata, alih: v.alih, warna: v.warna, aksen: v.aksen, huruf: v.huruf, merek: v.merek }); buka('video'); };
	const kerja = $derived(!!foto.asli || video.adegan.length > 0 || !!auto.hasil);
	onMount(() => {
		const p = data.produk.find((x) => x.id === page.url.searchParams.get('produk'));
		if (p) { foto.judul = p.nama; if (p.harga) foto.harga = `Rp ${p.harga.toLocaleString('id-ID')}`; teks.produk = auto.produk = p.id; auto.nama = p.nama; auto.harga = p.harga ? String(p.harga) : ''; if (p.foto) muatGambar(p.foto).then((g) => { foto.asli = auto.asli = kecilkan(g, 2200); foto.nama = p.nama; }).catch((e) => lapor({ error: e.message })); }
		const jaga = (/** @type {BeforeUnloadEvent} */ e) => { if (kerja) e.preventDefault(); }; addEventListener('beforeunload', jaga); return () => removeEventListener('beforeunload', jaga);
	});
</script>

<svelte:head><title>Studio Iklan</title></svelte:head>
<Bingkai unit={data.unit} tab="studio" {kabar}>
	<div class="ganti sub" role="group" aria-label="Alat Studio">{#each TAB as [k, n] (k)}<button type="button" aria-pressed={data.tab === k} onclick={() => { kabar = null; buka(k); }}>{n}</button>{/each}</div>
	<!-- Tetap hidup saat pindah tab, supaya pembuatan yang sedang berjalan tidak terputus -->
	<div hidden={data.tab !== 'otomatis'}><Otomatis {data} bind:d={auto} kabar={lapor} {kefoto} {kevideo} /></div>
	{#if data.tab === 'foto'}<Foto {data} bind:d={foto} kabar={lapor} />{:else if data.tab === 'video'}<Video {data} bind:d={video} kabar={lapor} />{:else if data.tab === 'teks'}<Teks {data} bind:d={teks} kabar={lapor} kefoto={(v) => { foto.judul = v.judul; foto.sub = v.teks.length <= 90 ? v.teks : v.deskripsi || ''; goto('?tab=foto', { noScroll: true }); }} />{:else if data.tab === 'pustaka'}<Pustaka {data} kabar={lapor} />{/if}
</Bingkai>

<style>.sub { justify-self: start; }</style>
